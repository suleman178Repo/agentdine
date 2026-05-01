import logging
import hmac
import hashlib
from datetime import datetime, timedelta
from uuid import uuid4

import httpx
import redis
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy.orm import Session
from pydantic import BaseModel
from backend.core.config import settings
from backend.db.database import get_db
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Customer
from backend.agents.waiter_agent import chat_with_waiter
from backend.agents.kitchen_agent import validate_order

router = APIRouter()
logger = logging.getLogger(__name__)
VIP_ORDER_COUNT_THRESHOLD = 10
VIP_TOTAL_SPENT_THRESHOLD = 20000
INACTIVE_DAYS_THRESHOLD = 60
PROCESSED_EVENT_TTL_SECONDS = 3600
WEBHOOK_SIGNATURE_HEADER = "x-hub-signature-256"
REDIS_IDEMPOTENCY_KEY_PREFIX = "agentdine:webhook:event:"


def determine_customer_tag(total_orders: int, total_spent: float, last_order_at: datetime | None) -> str:
    if total_orders >= VIP_ORDER_COUNT_THRESHOLD or total_spent >= VIP_TOTAL_SPENT_THRESHOLD:
        return "vip"
    if total_orders <= 1:
        return "new"
    if last_order_at and last_order_at < datetime.utcnow() - timedelta(days=INACTIVE_DAYS_THRESHOLD):
        return "inactive"
    return "active"

sessions = {}
processed_webhook_events = {}
redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)


class ChatMessage(BaseModel):
    customer_phone: str
    message: str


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


def process_chat_message(data: ChatMessage, db: Session) -> dict:
    if data.customer_phone not in sessions:
        sessions[data.customer_phone] = []

    history = sessions[data.customer_phone]

    # Get real menu from database
    menu_items = db.query(MenuItem).filter(
        MenuItem.is_available == True
    ).all()

    menu = []
    for item in menu_items:
        inventory = db.query(Inventory).filter(
            Inventory.menu_item_id == item.id
        ).first()
        stock = inventory.quantity_available if inventory else 0
        menu.append({
            "name": item.name,
            "price": float(item.price),
            "category": item.category,
            "stock": stock
        })

    try:
        # Waiter Agent processes the message
        result = chat_with_waiter(data.message, history, menu)
        sessions[data.customer_phone] = result["conversation_history"]
    except Exception as exc:
        logger.exception(
            "waiter_agent_failed phone=%s error=%s",
            data.customer_phone,
            str(exc),
        )
        raise HTTPException(status_code=502, detail="Failed to process chat message") from exc

    # If order is confirmed, Kitchen Agent validates it
    kitchen_result = None
    order_saved = None

    if result["order_confirmed"]:
        try:
            kitchen_result = validate_order(
                result["order_confirmed"]["items"], db
            )
        except Exception as exc:
            logger.exception(
                "kitchen_validation_failed phone=%s error=%s",
                data.customer_phone,
                str(exc),
            )
            raise HTTPException(status_code=500, detail="Failed to validate order") from exc

        # If Kitchen Agent approves, save order to database
        if kitchen_result["approved"]:
            try:
                now = datetime.utcnow()
                customer = db.query(Customer).filter(Customer.phone == data.customer_phone).first()
                if not customer:
                    customer = Customer(
                        phone=data.customer_phone,
                        total_orders=0,
                        total_spent=0,
                        first_order_at=now,
                        tag="new",
                    )
                    db.add(customer)
                    db.flush()

                current_total_orders = customer.total_orders or 0
                current_total_spent = float(customer.total_spent or 0)
                order_total = float(kitchen_result["total_amount"])

                customer.total_orders = current_total_orders + 1
                customer.total_spent = round(current_total_spent + order_total, 2)
                if not customer.first_order_at:
                    customer.first_order_at = now
                customer.last_order_at = now
                customer.tag = determine_customer_tag(
                    total_orders=customer.total_orders,
                    total_spent=float(customer.total_spent),
                    last_order_at=customer.last_order_at,
                )

                new_order = Order(
                    customer_phone=data.customer_phone,
                    customer_id=customer.id,
                    status="confirmed",
                    total_amount=kitchen_result["total_amount"],
                    order_source="whatsapp",
                )
                db.add(new_order)
                db.flush()

                for item in kitchen_result["validated_items"]:
                    order_item = OrderItem(
                        order_id=new_order.id,
                        menu_item_id=item["menu_item_id"],
                        quantity=item["quantity"],
                        customization=item["customization"],
                        price=item["price"]
                    )
                    db.add(order_item)

                    # Deduct inventory
                    inventory = db.query(Inventory).filter(
                        Inventory.menu_item_id == item["menu_item_id"]
                    ).first()
                    if inventory:
                        inventory.quantity_available -= item["quantity"]

                db.commit()

                order_saved = {
                    "order_id": new_order.id,
                    "customer_id": customer.id,
                    "total_amount": kitchen_result["total_amount"],
                    "status": "confirmed",
                    "customer_tag": customer.tag,
                }
                logger.info(
                    "order_confirmed phone=%s order_id=%s customer_id=%s total_amount=%s tag=%s",
                    data.customer_phone,
                    new_order.id,
                    customer.id,
                    kitchen_result["total_amount"],
                    customer.tag,
                )

                # Clear session after successful order
                sessions[data.customer_phone] = []
            except Exception as exc:
                db.rollback()
                logger.exception(
                    "order_persist_failed phone=%s error=%s",
                    data.customer_phone,
                    str(exc),
                )
                raise HTTPException(status_code=500, detail="Failed to save order") from exc
        else:
            logger.info(
                "order_rejected phone=%s reason=%s",
                data.customer_phone,
                kitchen_result.get("message", "validation_failed"),
            )

    response_payload = {
        "reply": result["reply"],
        "order_confirmed": result["order_confirmed"],
        "kitchen_validation": kitchen_result,
        "order_saved": order_saved
    }
    return response_payload


def extract_meta_messages(payload: dict) -> list[dict]:
    extracted = []
    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            # Ignore delivery/read status updates; we only process customer messages.
            if value.get("statuses"):
                continue
            for message in value.get("messages", []):
                if message.get("type") != "text":
                    continue
                text_body = message.get("text", {}).get("body")
                from_number = message.get("from")
                message_id = message.get("id")
                if text_body and from_number:
                    extracted.append(
                        {
                            "message_id": message_id,
                            "customer_phone": f"+{from_number}" if not from_number.startswith("+") else from_number,
                            "message_text": text_body,
                        }
                    )
    return extracted


def send_whatsapp_reply(to_phone: str, reply_text: str) -> None:
    url = f"https://graph.facebook.com/v20.0/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    headers = {
        "Authorization": f"Bearer {settings.WHATSAPP_TOKEN}",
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

        logger.info(
            "webhook_received request_id=%s event_id=%s phone=%s",
            request_id,
            event_id,
            message["customer_phone"],
        )
        try:
            chat_result = process_chat_message(
                ChatMessage(customer_phone=message["customer_phone"], message=message["message_text"]),
                db,
            )
            send_whatsapp_reply(message["customer_phone"], chat_result["reply"])
            processed_count += 1
            logger.info(
                "webhook_processed request_id=%s event_id=%s phone=%s",
                request_id,
                event_id,
                message["customer_phone"],
            )
        except Exception as exc:
            failed_count += 1
            release_event_lock(event_id)
            logger.exception(
                "webhook_processing_failed request_id=%s event_id=%s phone=%s error=%s",
                request_id,
                event_id,
                message["customer_phone"],
                str(exc),
            )

    return {
        "status": "ok",
        "processed": processed_count,
        "duplicates_skipped": duplicate_count,
        "failed": failed_count,
    }


@router.post("/chat")
def chat(data: ChatMessage, db: Session = Depends(get_db)):
    return process_chat_message(data, db)