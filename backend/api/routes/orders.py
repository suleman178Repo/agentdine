import logging

import redis.asyncio as aioredis
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.core.config import settings
from backend.core.deps import get_current_restaurant_id
from backend.core.security import decode_access_token
from backend.core.notifications import order_channel
from backend.db.models import Order, OrderItem, MenuItem, Inventory, Customer, Restaurant
from datetime import datetime
from backend.db.schemas import OrderCreate, OrderResponse
from backend.core import order_status as OS

router = APIRouter()
logger = logging.getLogger(__name__)

# Customer-fault failed deliveries before a customer is blacklisted.
BLACKLIST_THRESHOLD = 3


class OrderStatusUpdate(BaseModel):
    status: str
    failure_reason: str | None = None


@router.post("/orders", response_model=OrderResponse)
def create_order(
    order_data: OrderCreate,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    total_amount = 0
    validated_items = []

    # Step 1 - Validate each item and check inventory
    for item in order_data.items:
        menu_item = db.query(MenuItem).filter(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.id == item.menu_item_id,
            MenuItem.is_available == True
        ).first()

        if not menu_item:
            raise HTTPException(
                status_code=404,
                detail=f"Menu item {item.menu_item_id} not found or unavailable"
            )

        # Row-locked so two simultaneous orders can't both take the last unit;
        # populate_existing() guarantees we read the value AS LOCKED, never a
        # stale session-cached copy.
        inventory = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id,
            Inventory.menu_item_id == item.menu_item_id
        ).with_for_update().populate_existing().first()

        if not inventory or inventory.quantity_available < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {menu_item.name}. Available: {inventory.quantity_available if inventory else 0}"
            )

        item_total = float(menu_item.price) * item.quantity
        total_amount += item_total

        validated_items.append({
            "menu_item": menu_item,
            "inventory": inventory,
            "quantity": item.quantity,
            "customization": item.customization,
            "price": float(menu_item.price)
        })

    # Step 2 - Ensure customer exists / update metrics
    # Note: tagging thresholds are simple and adjustable:
    # - first order => "new"
    # - total_orders >= 10 => "vip"
    # - last order > 90 days ago => "inactive"
    # - otherwise => "active"
    customer = db.query(Customer).filter(
        Customer.restaurant_id == restaurant_id,
        Customer.phone == order_data.customer_phone
    ).first()
    now = datetime.utcnow()
    if not customer:
        customer = Customer(
            restaurant_id=restaurant_id,
            phone=order_data.customer_phone,
            total_orders=0,
            total_spent=0,
            first_order_at=now,
            last_order_at=now,
        )
        db.add(customer)
        db.flush()

    # Create the order (link to customer_id)
    new_order = Order(
        restaurant_id=restaurant_id,
        customer_phone=order_data.customer_phone,
        customer_id=customer.id,
        status="confirmed",
        total_amount=total_amount,
        order_source=order_data.order_source or "dashboard"
    )
    db.add(new_order)
    db.flush()

    # Step 3 - Create order items and deduct inventory
    order_items = []
    for validated in validated_items:
        order_item = OrderItem(
            restaurant_id=restaurant_id,
            order_id=new_order.id,
            menu_item_id=validated["menu_item"].id,
            quantity=validated["quantity"],
            customization=validated["customization"],
            price=validated["price"]
        )
        db.add(order_item)

        # Deduct from inventory
        validated["inventory"].quantity_available -= validated["quantity"]

    # Step 4 - Update customer metrics after order items & inventory have been added
    try:
        customer.total_orders = (customer.total_orders or 0) + 1
        # total_amount is a float here; keep DB Numeric in sync
        customer.total_spent = (float(customer.total_spent) if customer.total_spent is not None else 0) + float(total_amount)
        customer.last_order_at = now
        if not customer.first_order_at:
            customer.first_order_at = now

        # Recompute tag (canonical logic shared with the agent + customers API)
        from backend.core.customer_tags import determine_customer_tag
        customer.tag = determine_customer_tag(
            customer.total_orders or 0, float(customer.total_spent or 0), customer.last_order_at
        )

        db.commit()
        db.refresh(new_order)
    except Exception:
        db.rollback()
        raise

    try:
        from backend.core.notifications import announce_new_order
        announce_new_order(db, restaurant_id, new_order)
    except Exception as exc:
        logger.warning("order_notify_failed order_id=%s error=%s", new_order.id, str(exc))

    return {
        "id": new_order.id,
        "customer_phone": new_order.customer_phone,
        "status": new_order.status,
        "total_amount": float(new_order.total_amount),
        "order_source": new_order.order_source,
        "created_at": new_order.created_at,
        "items": [
            {
                "id": oi.id,
                "menu_item_id": oi.menu_item_id,
                "quantity": oi.quantity,
                "customization": oi.customization,
                "price": float(oi.price)
            }
            for oi in new_order.order_items
        ]
    }


@router.get("/orders")
def get_orders(
    status: str | None = Query(None, description="Filter by status (e.g. confirmed, preparing, delivered)"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    q = db.query(Order).filter(Order.restaurant_id == restaurant_id)
    if status:
        q = q.filter(Order.status == status)
    total = q.count()
    orders = q.order_by(Order.created_at.desc()).offset(offset).limit(limit).all()

    result = []
    for order in orders:
        result.append({
            "id": order.id,
            "customer_phone": order.customer_phone,
            "status": order.status,
            "total_amount": float(order.total_amount),
            "order_source": order.order_source,
            "delivery_address": order.delivery_address,
            "failure_reason": order.failure_reason,
            "delivered_at": order.delivered_at,
            "created_at": order.created_at,
            "items_count": len(order.order_items)
        })

    return {"orders": result, "total": total, "limit": limit, "offset": offset}


@router.get("/orders/stream")
async def stream_orders(token: str = Query(..., description="JWT (EventSource can't send headers)")):
    """
    Server-Sent Events stream of live order events for the authenticated
    restaurant. The dashboard opens this with an EventSource; it receives
    `new_order` and `order_updated` events in real time. Heartbeats every ~15s
    keep the connection alive through proxies.
    """
    payload = decode_access_token(token)
    if not payload or not payload.get("restaurant_id"):
        raise HTTPException(status_code=401, detail="Invalid or missing token")
    restaurant_id = int(payload["restaurant_id"])
    channel = order_channel(restaurant_id)

    async def event_gen():
        client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        pubsub = client.pubsub()
        await pubsub.subscribe(channel)
        try:
            yield ": connected\n\n"
            while True:
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=15.0)
                if message and message.get("type") == "message":
                    yield f"data: {message['data']}\n\n"
                else:
                    yield ": ping\n\n"  # heartbeat
        finally:
            for closer in ("aclose", "close"):
                try:
                    await getattr(pubsub, closer)()
                    break
                except Exception:
                    pass
            try:
                await client.aclose()
            except Exception:
                pass

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


@router.get("/orders/{order_id}")
def get_order_detail(
    order_id: int,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(
        Order.id == order_id, Order.restaurant_id == restaurant_id
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return {
        "id": order.id,
        "customer_phone": order.customer_phone,
        "customer_id": order.customer_id,
        "status": order.status,
        "total_amount": float(order.total_amount),
        "order_source": order.order_source,
        "delivery_address": order.delivery_address,
        "failure_reason": order.failure_reason,
        "delivered_at": order.delivered_at,
        "created_at": order.created_at,
        "items": [
            {
                "id": oi.id,
                "menu_item_id": oi.menu_item_id,
                "name": oi.menu_item.name if oi.menu_item else None,
                "quantity": oi.quantity,
                "customization": oi.customization,
                "price": float(oi.price),
            }
            for oi in order.order_items
        ],
    }


@router.patch("/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(
        Order.id == order_id, Order.restaurant_id == restaurant_id
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    new_status = data.status
    if new_status not in OS.ALLOWED_TRANSITIONS:
        raise HTTPException(status_code=422, detail=f"Unknown status '{new_status}'")
    if not OS.can_transition(order.status, new_status):
        raise HTTPException(
            status_code=409,
            detail=f"Cannot move order from '{order.status}' to '{new_status}'",
        )

    customer = db.query(Customer).filter(Customer.id == order.customer_id).first()

    if new_status == OS.FAILED:
        if data.failure_reason not in OS.FAILURE_REASONS:
            raise HTTPException(
                status_code=422,
                detail=f"failure_reason required, one of: {sorted(OS.FAILURE_REASONS)}",
            )
        order.failure_reason = data.failure_reason
        _handle_failed_delivery(db, customer, data.failure_reason)

    order.status = new_status

    if new_status == OS.DELIVERED:
        order.delivered_at = datetime.utcnow()
        _handle_successful_delivery(db, order, customer, restaurant_id)

    db.commit()
    db.refresh(order)

    try:
        from backend.core.notifications import announce_order_update
        announce_order_update(restaurant_id, order)
    except Exception as exc:
        logger.warning("order_update_notify_failed order_id=%s error=%s", order.id, str(exc))

    return {
        "id": order.id,
        "status": order.status,
        "failure_reason": order.failure_reason,
        "delivered_at": order.delivered_at,
    }


def _handle_successful_delivery(db: Session, order: Order, customer: Customer, restaurant_id: int) -> None:
    """On delivery: count the success, grant a loyalty reward at milestones, ask feedback."""
    if customer:
        customer.successful_orders = (customer.successful_orders or 0) + 1
        _maybe_grant_loyalty_reward(db, customer, restaurant_id)
    _request_feedback_on_delivery(db, order, customer, restaurant_id)


def _maybe_grant_loyalty_reward(db: Session, customer: Customer, restaurant_id: int) -> None:
    """Every `loyalty_threshold` successful deliveries earns a one-time discount."""
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    threshold = (restaurant.loyalty_threshold if restaurant else 5) or 0
    pct = (restaurant.loyalty_discount_pct if restaurant else 10) or 0
    if threshold > 0 and pct > 0 and customer.successful_orders % threshold == 0:
        customer.loyalty_reward_pct = pct
        logger.info(
            "loyalty_reward_granted restaurant_id=%s phone=%s successful=%s pct=%s",
            restaurant_id, customer.phone, customer.successful_orders, pct,
        )


def _handle_failed_delivery(db: Session, customer: Customer, reason: str) -> None:
    """
    Count a strike only when the failure is the customer's fault (wrong address,
    unreachable, refused). Restaurant/rider mistakes never penalize the customer.
    Three customer-fault strikes -> blacklisted for this restaurant.
    """
    if not customer or reason not in OS.CUSTOMER_FAULT_REASONS:
        return
    customer.failed_deliveries = (customer.failed_deliveries or 0) + 1
    if customer.failed_deliveries >= BLACKLIST_THRESHOLD:
        customer.is_blacklisted = True
        logger.info(
            "customer_blacklisted restaurant_id=%s phone=%s strikes=%s",
            customer.restaurant_id, customer.customer_phone if hasattr(customer, "customer_phone") else customer.phone,
            customer.failed_deliveries,
        )


def _request_feedback_on_delivery(db: Session, order: Order, customer: Customer, restaurant_id: int) -> None:
    """Open the feedback window and proactively send the rating request."""
    # Imported here to avoid a heavy import at module load.
    from backend.agents.graph import redis_client, _feedback_pending_key, FEEDBACK_PENDING_TTL_SECONDS
    from backend.agents.feedback_agent import delivery_feedback_message
    from backend.api.routes.webhook import send_whatsapp_reply

    phone = order.customer_phone
    try:
        redis_client.set(
            _feedback_pending_key(restaurant_id, phone), str(order.id), ex=FEEDBACK_PENDING_TTL_SECONDS
        )
    except Exception as exc:
        logger.warning("feedback_window_open_failed order_id=%s error=%s", order.id, str(exc))

    hint = (customer.name if customer and customer.name else customer.address if customer else "") or ""
    message = delivery_feedback_message(hint)
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    try:
        send_whatsapp_reply(
            phone, message,
            phone_number_id=restaurant.phone_number_id if restaurant else None,
            token=restaurant.whatsapp_token if restaurant else None,
        )
    except Exception as exc:
        # In dev / no WhatsApp the window is still open so the customer can rate.
        logger.warning("delivery_feedback_send_failed order_id=%s error=%s", order.id, str(exc))