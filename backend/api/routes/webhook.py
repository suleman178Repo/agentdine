import logging
import hmac
import hashlib
import json
from datetime import datetime, timedelta
from uuid import uuid4

import httpx
import redis
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy.orm import Session
from pydantic import BaseModel
from backend.core.config import settings
from backend.core.deps import get_current_restaurant
from backend.db.database import get_db
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Customer, Restaurant
from backend.agents.graph import agent_app

router = APIRouter()
logger = logging.getLogger(__name__)
VIP_ORDER_COUNT_THRESHOLD = 10
VIP_TOTAL_SPENT_THRESHOLD = 20000
INACTIVE_DAYS_THRESHOLD = 60
PROCESSED_EVENT_TTL_SECONDS = 3600
WEBHOOK_SIGNATURE_HEADER = "x-hub-signature-256"
REDIS_IDEMPOTENCY_KEY_PREFIX = "agentdine:webhook:event:"
REDIS_SESSION_KEY_PREFIX = "agentdine:session:"

processed_webhook_events = {}
redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)


# Until WhatsApp routing (M4) resolves the tenant from phone_number_id, chat
# defaults to the demo restaurant.
DEFAULT_RESTAURANT_ID = 1


class ChatMessage(BaseModel):
    customer_phone: str
    message: str
    restaurant_id: int = DEFAULT_RESTAURANT_ID
    sandbox: bool = False  # internal: owner test-drive, never persists orders


def cleanup_processed_events() -> None:
    now = datetime.utcnow()
    expired_keys = [
        event_id
        for event_id, ts in processed_webhook_events.items()
        if (now - ts).total_seconds() > PROCESSED_EVENT_TTL_SECONDS
    ]
    for event_id in expired_keys:
        processed_webhook_events.pop(event_id, None)


def is_duplicate_event(event_id: str | None) -> bool:
    if not event_id:
        return False
    redis_key = f"{REDIS_IDEMPOTENCY_KEY_PREFIX}{event_id}"
    try:
        # Atomic set with expiry for multi-worker safe idempotency.
        created = redis_client.set(redis_key, "1", ex=PROCESSED_EVENT_TTL_SECONDS, nx=True)
        return created is None
    except Exception as exc:
        # Fallback to in-memory guard if Redis is unavailable.
        logger.warning("redis_idempotency_unavailable event_id=%s error=%s", event_id, str(exc))
        cleanup_processed_events()
        if event_id in processed_webhook_events:
            return True
        processed_webhook_events[event_id] = datetime.utcnow()
        return False


def release_event_lock(event_id: str | None) -> None:
    if not event_id:
        return
    redis_key = f"{REDIS_IDEMPOTENCY_KEY_PREFIX}{event_id}"
    try:
        redis_client.delete(redis_key)
    except Exception as exc:
        logger.warning("redis_event_release_failed event_id=%s error=%s", event_id, str(exc))
        processed_webhook_events.pop(event_id, None)


def validate_webhook_signature(raw_body: bytes, signature_header: str | None) -> bool:
    if not settings.WHATSAPP_APP_SECRET:
        logger.warning("webhook_signature_skipped reason=missing_app_secret")
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected_signature = hmac.new(
        settings.WHATSAPP_APP_SECRET.encode("utf-8"),
        msg=raw_body,
        digestmod=hashlib.sha256,
    ).hexdigest()
    incoming_signature = signature_header.split("sha256=", 1)[1]
    return hmac.compare_digest(expected_signature, incoming_signature)


def get_conversation_history(restaurant_id: int, phone: str) -> list:
    """Load history from Redis."""
    key = f"agentdine:{restaurant_id}:session:{phone}"
    try:
        data = redis_client.get(key)
        if data:
            return json.loads(data)
    except Exception as exc:
        logger.warning("redis_history_load_failed phone=%s error=%s", phone, str(exc))
    return []


def save_conversation_history(restaurant_id: int, phone: str, history: list) -> None:
    """Save history to Redis with 30-minute expiry."""
    key = f"agentdine:{restaurant_id}:session:{phone}"
    try:
        redis_client.set(key, json.dumps(history), ex=1800)
    except Exception as exc:
        logger.warning("redis_history_save_failed phone=%s error=%s", phone, str(exc))


def process_chat_message(data: ChatMessage, db: Session) -> dict:
    restaurant_id = data.restaurant_id
    # 1. Load history from Redis
    history = get_conversation_history(restaurant_id, data.customer_phone)

    # 2. Get this restaurant's menu for the agent
    menu_items = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant_id,
        MenuItem.is_available == True
    ).all()

    menu = []
    for item in menu_items:
        inventory = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id,
            Inventory.menu_item_id == item.id
        ).first()
        stock = inventory.quantity_available if inventory else 0
        menu.append({
            "name": item.name,
            "price": float(item.price),
            "category": item.category,
            "stock": stock
        })

    # 3. Prepare initial state for LangGraph
    initial_state = {
        "restaurant_id": restaurant_id,
        "customer_phone": data.customer_phone,
        "message": data.message,
        "sandbox": data.sandbox,
        "history": history,
        "menu": menu,
        "db": db,
        "reply": None,
        "order_confirmed": None,
        "kitchen_validation": None,
        "order_saved": None,
        "feedback_saved": None
    }

    try:
        # 4. Invoke LangGraph Orchestrator
        final_state = agent_app.invoke(initial_state)

        # 5. Save updated history back to Redis
        save_conversation_history(restaurant_id, data.customer_phone, final_state["history"])

        # 5b. Persist the exchange so the owner can read conversations from the
        # dashboard (sandbox test-drives are not customer conversations).
        if not data.sandbox:
            try:
                from backend.db.models import ChatLog
                db.add(ChatLog(restaurant_id=restaurant_id, customer_phone=data.customer_phone,
                               direction="in", content=data.message))
                if final_state["reply"]:
                    db.add(ChatLog(restaurant_id=restaurant_id, customer_phone=data.customer_phone,
                                   direction="out", content=final_state["reply"]))
                db.commit()
            except Exception as exc:
                db.rollback()
                logger.warning("chat_log_persist_failed phone=%s error=%s", data.customer_phone, str(exc))
            try:
                from backend.core.notifications import publish_order_event
                publish_order_event(restaurant_id, {
                    "type": "chat_message",
                    "customer_phone": data.customer_phone,
                    "message": data.message,
                    "reply": final_state["reply"],
                })
            except Exception:
                pass

        return {
            "reply": final_state["reply"],
            "order_confirmed": final_state["order_confirmed"],
            "kitchen_validation": final_state["kitchen_validation"],
            "order_saved": final_state["order_saved"],
            "feedback_saved": final_state.get("feedback_saved")
        }
    except Exception as exc:
        logger.exception(
            "agent_graph_failed phone=%s error=%s",
            data.customer_phone,
            str(exc),
        )
        raise HTTPException(status_code=500, detail="Internal agent error")


def extract_meta_messages(payload: dict) -> list[dict]:
    extracted = []
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            # Ignore delivery/read status updates; we only process customer messages.
            if value.get("statuses"):
                continue
            # The business number that RECEIVED this message identifies the tenant.
            phone_number_id = value.get("metadata", {}).get("phone_number_id")
            for message in value.get("messages", []):
                from_number = message.get("from")
                if not from_number:
                    continue
                msg_type = message.get("type")
                text_body = message.get("text", {}).get("body") if msg_type == "text" else None
                if msg_type == "text" and not text_body:
                    continue
                extracted.append(
                    {
                        "message_id": message.get("id"),
                        "phone_number_id": phone_number_id,
                        "customer_phone": f"+{from_number}" if not from_number.startswith("+") else from_number,
                        "message_text": text_body,   # None for voice/image/etc.
                        "message_type": msg_type,
                    }
                )
    return extracted


UNSUPPORTED_TYPE_REPLY = (
    "Maaf kijiye, main sirf text messages samajh sakta hoon. 🙏 "
    "Baraye meherbani apna order likh kar bhejein.\n"
    "(Sorry, I can only understand text messages — please type your order.)"
)


def resolve_restaurant(db: Session, phone_number_id: str | None):
    """Map an incoming WhatsApp number id to its restaurant (tenant)."""
    if not phone_number_id:
        return None
    return db.query(Restaurant).filter(
        Restaurant.phone_number_id == phone_number_id,
        Restaurant.is_active == True,  # noqa: E712
    ).first()


def send_whatsapp_reply(to_phone: str, reply_text: str,
                        phone_number_id: str | None = None, token: str | None = None) -> None:
    # Send from the restaurant's own number/token; fall back to the platform's.
    from_number_id = phone_number_id or settings.WHATSAPP_PHONE_NUMBER_ID
    send_token = token or settings.WHATSAPP_TOKEN
    url = f"https://graph.facebook.com/v20.0/{from_number_id}/messages"
    headers = {
        "Authorization": f"Bearer {send_token}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": to_phone.replace("+", ""),
        "type": "text",
        "text": {"body": reply_text},
    }

    with httpx.Client(timeout=20.0) as client:
        response = client.post(url, headers=headers, json=payload)
        if response.status_code >= 400:
            logger.error(
                "whatsapp_send_failed status=%s phone=%s body=%s",
                response.status_code,
                to_phone,
                response.text,
            )
        response.raise_for_status()


@router.get("/webhook")
def verify_whatsapp_webhook(
    hub_mode: str = Query(default="", alias="hub.mode"),
    hub_verify_token: str = Query(default="", alias="hub.verify_token"),
    hub_challenge: str = Query(default="", alias="hub.challenge"),
):
    if hub_mode != "subscribe" or hub_verify_token != settings.WHATSAPP_VERIFY_TOKEN:
        logger.warning("webhook_verify_failed mode=%s", hub_mode)
        raise HTTPException(status_code=403, detail="Webhook verification failed")
    logger.info("webhook_verified")
    return Response(content=hub_challenge, media_type="text/plain")


@router.get("/webhook/status")
def webhook_status():
    return {
        "status": "ok",
        "verify_token_configured": bool(settings.WHATSAPP_VERIFY_TOKEN),
        "app_secret_configured": bool(settings.WHATSAPP_APP_SECRET),
        "whatsapp_token_configured": bool(settings.WHATSAPP_TOKEN),
        "phone_number_id_configured": bool(settings.WHATSAPP_PHONE_NUMBER_ID),
    }


@router.post("/webhook")
async def receive_whatsapp_webhook(request: Request, db: Session = Depends(get_db)):
    request_id = str(uuid4())
    raw_body = await request.body()
    signature_header = request.headers.get(WEBHOOK_SIGNATURE_HEADER)
    if not validate_webhook_signature(raw_body, signature_header):
        logger.warning("webhook_signature_invalid request_id=%s", request_id)
        raise HTTPException(status_code=403, detail="Invalid webhook signature")

    try:
        payload = await request.json()
    except Exception:
        logger.warning("webhook_invalid_json request_id=%s", request_id)
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    extracted_messages = extract_meta_messages(payload)
    if not extracted_messages:
        logger.info("webhook_ignored request_id=%s reason=no_messages", request_id)
        return {"status": "ignored", "reason": "no_messages"}

    processed_count = 0
    duplicate_count = 0
    failed_count = 0
    for message in extracted_messages:
        event_id = message.get("message_id")
        if is_duplicate_event(event_id):
            duplicate_count += 1
            logger.info(
                "webhook_duplicate request_id=%s event_id=%s phone=%s",
                request_id,
                event_id,
                message["customer_phone"],
            )
            continue

        # Route this message to the restaurant that owns the receiving number.
        restaurant = resolve_restaurant(db, message.get("phone_number_id"))
        if not restaurant:
            release_event_lock(event_id)
            logger.warning(
                "webhook_unrouted request_id=%s event_id=%s phone_number_id=%s reason=no_restaurant",
                request_id, event_id, message.get("phone_number_id"),
            )
            continue

        logger.info(
            "webhook_received request_id=%s event_id=%s restaurant_id=%s phone=%s type=%s",
            request_id,
            event_id,
            restaurant.id,
            message["customer_phone"],
            message.get("message_type"),
        )

        # Voice notes / images / etc: politely ask for text instead of silence.
        if message["message_text"] is None:
            try:
                send_whatsapp_reply(
                    message["customer_phone"], UNSUPPORTED_TYPE_REPLY,
                    phone_number_id=restaurant.phone_number_id,
                    token=restaurant.whatsapp_token,
                )
            except Exception as exc:
                logger.warning("unsupported_type_reply_failed event_id=%s error=%s", event_id, str(exc))
            processed_count += 1
            continue

        # Phase 1: run the agents. Failure here means the message was NOT
        # handled -> release the dedupe lock so Meta's retry gets another shot.
        try:
            chat_result = process_chat_message(
                ChatMessage(
                    customer_phone=message["customer_phone"],
                    message=message["message_text"],
                    restaurant_id=restaurant.id,
                ),
                db,
            )
        except Exception as exc:
            failed_count += 1
            release_event_lock(event_id)
            logger.exception(
                "webhook_processing_failed request_id=%s event_id=%s phone=%s error=%s",
                request_id, event_id, message["customer_phone"], str(exc),
            )
            continue

        # Phase 2: send the reply. The message WAS processed (an order may be
        # saved) - do NOT release the lock on a send failure, or Meta's retry
        # would re-run the agents against an already-saved order.
        try:
            send_whatsapp_reply(
                message["customer_phone"], chat_result["reply"],
                phone_number_id=restaurant.phone_number_id,
                token=restaurant.whatsapp_token,
            )
        except Exception as exc:
            logger.error(
                "webhook_reply_send_failed request_id=%s event_id=%s phone=%s error=%s",
                request_id, event_id, message["customer_phone"], str(exc),
            )

        processed_count += 1
        logger.info(
            "webhook_processed request_id=%s event_id=%s phone=%s",
            request_id, event_id, message["customer_phone"],
        )

    return {
        "status": "ok",
        "processed": processed_count,
        "duplicates_skipped": duplicate_count,
        "failed": failed_count,
    }


@router.post("/chat")
def chat(data: ChatMessage, db: Session = Depends(get_db)):
    """
    Dev/demo chat simulator. DISABLED in production: it is unauthenticated and
    accepts an arbitrary restaurant_id, which would let anyone place fake
    orders and burn LLM quota. Real traffic comes through the signature-
    verified /webhook; owners test via the authenticated /chat/test.
    """
    if settings.APP_ENV == "production":
        raise HTTPException(status_code=404, detail="Not found")
    return process_chat_message(data, db)


class SandboxMessage(BaseModel):
    message: str


@router.post("/chat/test")
def chat_test(
    data: SandboxMessage,
    restaurant=Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    """
    Owner sandbox: talk to YOUR OWN AI waiter before going live. Runs the full
    agent pipeline (menu, kitchen validation, pricing, persona) but never saves
    an order or touches real customers. Also marks the 'bot tested' onboarding step.
    """
    sandbox_phone = f"+sandbox-{restaurant.id}"
    result = process_chat_message(
        ChatMessage(
            customer_phone=sandbox_phone,
            message=data.message,
            restaurant_id=restaurant.id,
            sandbox=True,
        ),
        db,
    )
    if not restaurant.bot_tested_at:
        restaurant.bot_tested_at = datetime.utcnow()
        db.commit()
    return result
