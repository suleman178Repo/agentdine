"""
Real-time order notifications.

Two channels, both fired when an order is created:
  1. Redis Pub/Sub  -> the owner's live dashboard (SSE) updates instantly.
  2. WhatsApp        -> the owner's phone buzzes even if the dashboard is closed.

Publishing is decoupled via Redis so the worker that saves an order and the
worker holding the owner's SSE connection don't have to be the same process.
"""
import json
import logging

import redis

from backend.core.config import settings
from backend.db.models import Order, Restaurant

logger = logging.getLogger(__name__)

_redis = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)


def order_channel(restaurant_id: int) -> str:
    return f"agentdine:{restaurant_id}:orders"


def _order_event(order: Order, event_type: str) -> dict:
    return {
        "type": event_type,  # new_order | order_updated
        "order_id": order.id,
        "status": order.status,
        "customer_phone": order.customer_phone,
        "total_amount": float(order.total_amount),
        "delivery_address": order.delivery_address,
        "items_count": len(order.order_items),
        "created_at": order.created_at.isoformat() if order.created_at else None,
    }


def publish_order_event(restaurant_id: int, event: dict) -> None:
    try:
        _redis.publish(order_channel(restaurant_id), json.dumps(event))
    except Exception as exc:
        logger.warning("order_event_publish_failed rid=%s error=%s", restaurant_id, str(exc))


def _notify_owner_whatsapp(restaurant: Restaurant, event: dict) -> None:
    """WhatsApp the owner about a new order (only if configured + connected)."""
    if not restaurant or not restaurant.notification_phone or not restaurant.phone_number_id:
        return
    from backend.api.routes.webhook import send_whatsapp_reply  # lazy: avoid import cycle

    addr = event.get("delivery_address") or "-"
    msg = (
        f"🔔 *New order #{event['order_id']}*\n"
        f"Rs.{event['total_amount']:.0f} · {event['items_count']} item(s)\n"
        f"📞 {event['customer_phone']}\n📍 {addr}"
    )
    try:
        send_whatsapp_reply(
            restaurant.notification_phone, msg,
            phone_number_id=restaurant.phone_number_id, token=restaurant.whatsapp_token,
        )
    except Exception as exc:
        logger.warning("owner_whatsapp_alert_failed rid=%s error=%s", restaurant.id, str(exc))


def announce_new_order(db, restaurant_id: int, order: Order) -> None:
    """Fire both notification channels for a freshly created order."""
    event = _order_event(order, "new_order")
    publish_order_event(restaurant_id, event)
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    _notify_owner_whatsapp(restaurant, event)


def announce_order_update(restaurant_id: int, order: Order) -> None:
    """Push a live status change to the dashboard (no WhatsApp for updates)."""
    publish_order_event(restaurant_id, _order_event(order, "order_updated"))


def announce_negative_feedback(db, restaurant_id: int, feedback) -> None:
    """
    An unhappy customer (rating <= 2 / negative sentiment) is an emergency for a
    small restaurant — surface it like a new order: dashboard event + WhatsApp
    to the owner, so they can call the customer and fix it while it matters.
    """
    event = {
        "type": "feedback_alert",
        "feedback_id": feedback.id,
        "order_id": feedback.order_id,
        "customer_phone": feedback.customer_phone,
        "rating": feedback.rating,
        "sentiment": feedback.sentiment,
        "comment": feedback.comment,
    }
    publish_order_event(restaurant_id, event)

    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not restaurant or not restaurant.notification_phone or not restaurant.phone_number_id:
        return
    from backend.api.routes.webhook import send_whatsapp_reply  # lazy: avoid import cycle

    msg = (
        f"⚠️ *Unhappy customer!*\n"
        f"Rating: {feedback.rating or '-'} / 5\n"
        f"📞 {feedback.customer_phone}\n"
        f"💬 \"{(feedback.comment or '')[:150]}\"\n"
        f"Call them now — a quick apology can save this customer."
    )
    try:
        send_whatsapp_reply(
            restaurant.notification_phone, msg,
            phone_number_id=restaurant.phone_number_id, token=restaurant.whatsapp_token,
        )
    except Exception as exc:
        logger.warning("negative_feedback_alert_failed rid=%s error=%s", restaurant_id, str(exc))
