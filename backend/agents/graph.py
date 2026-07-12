from typing import Annotated, TypedDict, List, Optional
from langgraph.graph import StateGraph, END
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime, timedelta
import logging
import json
import redis
import hashlib

from backend.agents.waiter_agent import chat_with_waiter
from backend.agents.kitchen_agent import validate_order
from backend.agents.feedback_agent import parse_feedback, save_feedback, build_thank_you, survey_invite
from backend.core.customer_tags import determine_customer_tag
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Customer
from backend.core.config import settings

logger = logging.getLogger(__name__)

# Constants
APPEND_WINDOW_MINUTES = 6
FEEDBACK_PENDING_TTL_SECONDS = 86400  # 24h window to leave a rating

redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)


def _feedback_pending_key(restaurant_id: int, phone: str) -> str:
    return f"agentdine:{restaurant_id}:feedback:pending:{phone}"


def _looks_like_order(message: str, menu: List[dict]) -> bool:
    """
    True if the message references a menu item - meaning it's a new order, not a
    rating. Guards against a bare digit like "1 zinger burger" (or "1 7up" -
    short names count too) being mistaken for a 1-star review while a feedback
    request is pending.
    """
    lower = message.lower()
    for item in menu:
        name = item["name"].lower()
        if name in lower:  # full item name, any length ("7up", "coke")
            return True
        for token in name.split():
            if len(token) >= 3 and token in lower:
                return True
    return False

class AgentState(TypedDict):
    restaurant_id: int
    customer_phone: str
    message: str
    history: List[dict]
    menu: List[dict]
    reply: Optional[str]
    order_confirmed: Optional[dict]
    kitchen_validation: Optional[dict]
    order_saved: Optional[dict]
    feedback_saved: Optional[dict]
    sandbox: Optional[bool]  # owner test-drive: run agents but never save an order
    db: Session

def _blacklist_reply(message: str) -> str:
    """Polite refusal for a blacklisted customer, matched to their language."""
    from backend.agents.feedback_agent import detect_script
    script = detect_script(message)
    if script == "urdu_script":
        return "معذرت، اس وقت ہم آپ کا آرڈر قبول نہیں کر سکتے۔ براہ کرم ریسٹورنٹ سے رابطہ کریں۔"
    if script == "english":
        return "Sorry, we're unable to accept your order at this time. Please contact the restaurant."
    return "Maazrat, is waqt hum aapka order accept nahi kar sakte. Baraye meherbani restaurant se rabta karein."


def blocked_node(state: AgentState) -> AgentState:
    """Blacklisted customer: refuse politely and take no order."""
    reply = _blacklist_reply(state["message"])
    history = state["history"] + [
        {"role": "user", "content": state["message"]},
        {"role": "assistant", "content": reply},
    ]
    logger.info("order_blocked_blacklisted restaurant_id=%s phone=%s",
                state["restaurant_id"], state["customer_phone"])
    return {**state, "reply": reply, "history": history, "order_confirmed": None}


def feedback_node(state: AgentState) -> AgentState:
    """Capture a post-order rating and thank the customer in their language."""
    restaurant_id = state["restaurant_id"]
    phone = state["customer_phone"]
    message = state["message"]
    db = state["db"]

    pending_order_id = redis_client.get(_feedback_pending_key(restaurant_id, phone))
    order_id = int(pending_order_id) if pending_order_id and pending_order_id.isdigit() else None

    parsed = parse_feedback(message)
    try:
        fb = save_feedback(db, restaurant_id, phone, order_id, parsed, comment=message)
    except Exception as exc:
        db.rollback()
        logger.exception("feedback_node_failed phone=%s error=%s", phone, str(exc))
        raise

    redis_client.delete(_feedback_pending_key(restaurant_id, phone))

    # Bad experience -> alert the owner immediately (dashboard + WhatsApp).
    if (parsed["rating"] is not None and parsed["rating"] <= 2) or parsed["sentiment"] == "negative":
        try:
            from backend.core.notifications import announce_negative_feedback
            announce_negative_feedback(db, restaurant_id, fb)
        except Exception as exc:
            logger.warning("negative_feedback_notify_failed phone=%s error=%s", phone, str(exc))

    reply = build_thank_you(message, parsed)

    history = state["history"] + [
        {"role": "user", "content": message},
        {"role": "assistant", "content": reply},
    ]
    return {
        **state,
        "reply": reply,
        "history": history,
        "feedback_saved": {"feedback_id": fb.id, "rating": parsed["rating"], "sentiment": parsed["sentiment"]},
    }


def build_customer_context(db: Session, restaurant_id: int, phone: str) -> dict:
    """Load a returning customer's profile so the waiter can reuse their address/name."""
    customer = db.query(Customer).filter(
        Customer.restaurant_id == restaurant_id, Customer.phone == phone
    ).first()
    if not customer:
        return {"returning": False}
    return {
        "returning": True,
        "name": customer.name,
        "address": customer.address,
        "total_orders": customer.total_orders or 0,
        "loyalty_reward_pct": customer.loyalty_reward_pct,
    }


def build_restaurant_context(db: Session, restaurant_id: int) -> dict:
    """Restaurant identity for the waiter persona (name + cuisine)."""
    from backend.db.models import Restaurant
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        return {}
    return {"name": r.name, "cuisine": r.cuisine}


def waiter_node(state: AgentState) -> AgentState:
    customer_context = build_customer_context(state["db"], state["restaurant_id"], state["customer_phone"])
    restaurant_context = build_restaurant_context(state["db"], state["restaurant_id"])

    # If we are coming back from a kitchen rejection, we pass the "issue" as the user message
    # so the waiter can explain it.
    if state.get("kitchen_validation") and not state["kitchen_validation"]["approved"]:
        issue_desc = " ".join([i["message"] for i in state["kitchen_validation"]["issues"]])
        instruction = f"INTERNAL SYSTEM NOTIFICATION: The kitchen rejected the order for these reasons: {issue_desc}. Explain this to the customer in their language and suggest the alternatives mentioned."
        result = chat_with_waiter(instruction, state["history"], state["menu"], customer_context, restaurant_context)
    else:
        result = chat_with_waiter(state["message"], state["history"], state["menu"], customer_context, restaurant_context)

    return {
        **state,
        "reply": result["reply"],
        "order_confirmed": result["order_confirmed"],
        "history": result["conversation_history"]
    }

def kitchen_node(state: AgentState) -> AgentState:
    if not state["order_confirmed"]:
        return state
    try:
        kitchen_result = validate_order(state["order_confirmed"]["items"], state["db"], state["restaurant_id"])
        return {**state, "kitchen_validation": kitchen_result}
    except Exception as exc:
        logger.exception("kitchen_node_failed phone=%s error=%s", state["customer_phone"], str(exc))
        raise

def persistence_node(state: AgentState) -> AgentState:
    kitchen_result = state["kitchen_validation"]
    phone = state["customer_phone"]
    db = state["db"]
    
    if not kitchen_result or not kitchen_result["approved"]:
        return state

    # SANDBOX (owner test-drive): everything up to here ran for real — menu,
    # kitchen validation, pricing — but nothing is persisted.
    if state.get("sandbox"):
        total = float(kitchen_result["total_amount"])
        reply = state["reply"] + f" 🧪 (Test mode — order NOT saved. Total would be Rs.{total:.0f})"
        return {**state, "reply": reply,
                "order_saved": {"order_id": None, "total_amount": total, "sandbox": True}}

    # IDEMPOTENCY CHECK. If Redis is down we proceed WITHOUT the lock — a rare
    # duplicate order beats refusing every order during a Redis outage.
    order_hash = hashlib.md5(json.dumps(state["order_confirmed"], sort_keys=True).encode()).hexdigest()
    lock_key = f"agentdine:{state['restaurant_id']}:lock:order:{phone}:{order_hash}"
    try:
        acquired = redis_client.set(lock_key, "processing", ex=120, nx=True)
    except Exception as exc:
        logger.warning("order_lock_redis_unavailable phone=%s error=%s", phone, str(exc))
        acquired = True
    if not acquired:
        return state

    restaurant_id = state["restaurant_id"]
    try:
        now = datetime.utcnow()
        customer = db.query(Customer).filter(
            Customer.restaurant_id == restaurant_id, Customer.phone == phone
        ).first()
        if not customer:
            customer = Customer(restaurant_id=restaurant_id, phone=phone, total_orders=0,
                                total_spent=0, first_order_at=now, tag="new")
            db.add(customer)
            db.flush()

        # Address / name captured by the waiter (fall back to what we already know).
        confirmed = state["order_confirmed"] or {}
        delivery_address = confirmed.get("delivery_address") or customer.address
        confirmed_name = confirmed.get("customer_name")
        if confirmed_name and str(confirmed_name).strip().lower() not in ("", "null", "none", "unknown"):
            customer.name = confirmed_name.strip()
        if delivery_address:
            customer.address = delivery_address  # remember for next time

        # Only append to an order the kitchen hasn't started yet. Once it's
        # preparing/delivered/cancelled, new items are a NEW order.
        recent_order = db.query(Order).filter(
            Order.restaurant_id == restaurant_id,
            Order.customer_id == customer.id,
            Order.status == "confirmed",
            Order.created_at >= now - timedelta(minutes=APPEND_WINDOW_MINUTES)
        ).order_by(desc(Order.created_at)).first()

        # Apply a one-time loyalty reward (new orders only) - persistence is the
        # source of truth for the charged amount even if the LLM's quote drifts.
        base_amount = float(kitchen_result["total_amount"])
        charge_amount = base_amount
        loyalty_pct = None
        if not recent_order and customer.loyalty_reward_pct:
            loyalty_pct = int(customer.loyalty_reward_pct)
            charge_amount = round(base_amount * (1 - loyalty_pct / 100.0), 2)
            customer.loyalty_reward_pct = None  # consumed

        order_to_update = None
        if recent_order:
            order_to_update = recent_order
            order_to_update.total_amount = float(order_to_update.total_amount) + base_amount
            if delivery_address and not order_to_update.delivery_address:
                order_to_update.delivery_address = delivery_address
        else:
            order_to_update = Order(
                restaurant_id=restaurant_id,
                customer_phone=phone,
                customer_id=customer.id,
                status="confirmed",
                total_amount=charge_amount,
                order_source="whatsapp",
                delivery_address=delivery_address,
            )
            db.add(order_to_update)
            db.flush()
            customer.total_orders = (customer.total_orders or 0) + 1

        for item in kitchen_result["validated_items"]:
            db.add(OrderItem(
                restaurant_id=restaurant_id,
                order_id=order_to_update.id,
                menu_item_id=item["menu_item_id"],
                quantity=item["quantity"],
                customization=item["customization"],
                price=item["price"]
            ))
            # Row-lock the inventory so two simultaneous orders can't both take
            # the last unit; floor at 0 (a rare oversell is logged, not negative).
            # populate_existing() is ESSENTIAL: this row was already loaded into
            # the session while building the menu, and without it the lock would
            # return the STALE cached quantity -> lost updates under concurrency.
            inv = db.query(Inventory).filter(
                Inventory.restaurant_id == restaurant_id,
                Inventory.menu_item_id == item["menu_item_id"]
            ).with_for_update().populate_existing().first()
            if inv:
                if inv.quantity_available < item["quantity"]:
                    logger.warning("oversell_detected restaurant_id=%s item=%s available=%s ordered=%s",
                                   restaurant_id, item["name"], inv.quantity_available, item["quantity"])
                inv.quantity_available = max(0, inv.quantity_available - item["quantity"])

        customer.total_spent = round(float(customer.total_spent or 0) + charge_amount, 2)
        customer.last_order_at = now
        customer.tag = determine_customer_tag(customer.total_orders, float(customer.total_spent), customer.last_order_at)

        db.commit()

        # Notify the owner's dashboard (+ WhatsApp) in real time.
        try:
            from backend.core.notifications import announce_new_order, announce_order_update
            if recent_order:
                announce_order_update(restaurant_id, order_to_update)
            else:
                announce_new_order(db, restaurant_id, order_to_update)
        except Exception as exc:
            logger.warning("order_notify_failed order_id=%s error=%s", order_to_update.id, str(exc))

        # Feedback is requested AFTER delivery (see PATCH /orders/{id}/status),
        # not at order confirmation.
        reply_suffix = f" (Updated Order #{order_to_update.id})" if recent_order else f" (Order #{order_to_update.id})"
        reply = state["reply"] + reply_suffix
        order_saved = {
            "order_id": order_to_update.id,
            "total_amount": charge_amount,
            "loyalty_discount_pct": loyalty_pct,
            "appended": bool(recent_order),
        }
        return {**state, "order_saved": order_saved, "reply": reply}
    except Exception as exc:
        db.rollback()
        try:
            redis_client.delete(lock_key)
        except Exception:
            pass  # Redis down; lock (if any) expires on its own TTL
        logger.exception("persistence_node_failed phone=%s error=%s", phone, str(exc))
        raise

def should_continue_to_kitchen(state: AgentState):
    # If the kitchen already rejected once, the waiter has just explained that
    # rejection to the customer; do not re-validate. This prevents an infinite
    # waiter<->kitchen loop if the model keeps re-confirming an out-of-stock item.
    if state.get("kitchen_validation") and not state["kitchen_validation"]["approved"]:
        return END
    if state["order_confirmed"]:
        return "kitchen"
    return END

def should_continue_to_persistence(state: AgentState):
    if state["kitchen_validation"]:
        if state["kitchen_validation"]["approved"]:
            return "persistence"
        else:
            # Loop back to waiter to explain the rejection
            return "waiter"
    return END

def route_intent(state: AgentState):
    """
    Entry router: decide whether this message is a post-order rating (Feedback
    Agent) or a normal customer interaction (Waiter Agent). Feedback only wins
    when a rating window is open AND the message isn't itself a new order.
    """
    restaurant_id = state["restaurant_id"]
    phone = state["customer_phone"]

    # Blacklisted customers cannot place orders.
    customer = state["db"].query(Customer).filter(
        Customer.restaurant_id == restaurant_id, Customer.phone == phone
    ).first()
    if customer and customer.is_blacklisted:
        return "blocked"

    try:
        pending = redis_client.get(_feedback_pending_key(restaurant_id, phone))
    except Exception:
        pending = None

    if not pending:
        return "waiter"

    # A message naming a menu item is a new order, not a rating.
    if _looks_like_order(state["message"], state["menu"]):
        redis_client.delete(_feedback_pending_key(restaurant_id, phone))
        return "waiter"

    if parse_feedback(state["message"])["is_feedback"]:
        return "feedback"

    # Ambiguous (a question, etc.) - close the window and treat normally.
    redis_client.delete(_feedback_pending_key(restaurant_id, phone))
    return "waiter"


workflow = StateGraph(AgentState)
workflow.add_node("waiter", waiter_node)
workflow.add_node("kitchen", kitchen_node)
workflow.add_node("persistence", persistence_node)
workflow.add_node("feedback", feedback_node)
workflow.add_node("blocked", blocked_node)
workflow.set_conditional_entry_point(
    route_intent, {"waiter": "waiter", "feedback": "feedback", "blocked": "blocked"}
)
workflow.add_conditional_edges("waiter", should_continue_to_kitchen, {"kitchen": "kitchen", END: END})
workflow.add_conditional_edges("kitchen", should_continue_to_persistence, {"persistence": "persistence", "waiter": "waiter"})
workflow.add_edge("persistence", END)
workflow.add_edge("feedback", END)
workflow.add_edge("blocked", END)
agent_app = workflow.compile()
