from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.db.models import Customer, Order

router = APIRouter()
VIP_ORDER_COUNT_THRESHOLD = 10
VIP_TOTAL_SPENT_THRESHOLD = 20000
INACTIVE_DAYS_THRESHOLD = 60


def determine_customer_tag(total_orders: int, total_spent: float, last_order_at):
    if total_orders >= VIP_ORDER_COUNT_THRESHOLD or total_spent >= VIP_TOTAL_SPENT_THRESHOLD:
        return "vip"
    if total_orders <= 1:
        return "new"
    if last_order_at and last_order_at < datetime.utcnow() - timedelta(days=INACTIVE_DAYS_THRESHOLD):
        return "inactive"
    return "active"


@router.get("/customers")
def get_customers(
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    customers = db.query(Customer).filter(
        Customer.restaurant_id == restaurant_id
    ).order_by(Customer.last_order_at.desc().nullslast()).all()

    result = []
    needs_commit = False
    for customer in customers:
        computed_tag = determine_customer_tag(
            total_orders=customer.total_orders or 0,
            total_spent=float(customer.total_spent or 0),
            last_order_at=customer.last_order_at,
        )
        if customer.tag != computed_tag:
            customer.tag = computed_tag
            needs_commit = True

        result.append(
            {
                "id": customer.id,
                "phone": customer.phone,
                "name": customer.name,
                "address": customer.address,
                "total_orders": customer.total_orders or 0,
                "total_spent": float(customer.total_spent or 0),
                "successful_orders": customer.successful_orders or 0,
                "failed_deliveries": customer.failed_deliveries or 0,
                "is_blacklisted": customer.is_blacklisted,
                "loyalty_reward_pct": customer.loyalty_reward_pct,
                "first_order_at": customer.first_order_at,
                "last_order_at": customer.last_order_at,
                "tag": customer.tag,
                "created_at": customer.created_at,
            }
        )

    if needs_commit:
        db.commit()

    return {"customers": result, "total": len(result)}


@router.get("/customers/{customer_id}")
def get_customer(
    customer_id: int,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id, Customer.restaurant_id == restaurant_id
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    recent_orders = (
        db.query(Order)
        .filter(Order.restaurant_id == restaurant_id, Order.customer_id == customer_id)
        .order_by(Order.created_at.desc())
        .limit(10)
        .all()
    )

    computed_tag = determine_customer_tag(
        total_orders=customer.total_orders or 0,
        total_spent=float(customer.total_spent or 0),
        last_order_at=customer.last_order_at,
    )
    if customer.tag != computed_tag:
        customer.tag = computed_tag
        db.commit()

    return {
        "id": customer.id,
        "phone": customer.phone,
        "name": customer.name,
        "address": customer.address,
        "total_orders": customer.total_orders or 0,
        "total_spent": float(customer.total_spent or 0),
        "successful_orders": customer.successful_orders or 0,
        "failed_deliveries": customer.failed_deliveries or 0,
        "is_blacklisted": customer.is_blacklisted,
        "loyalty_reward_pct": customer.loyalty_reward_pct,
        "first_order_at": customer.first_order_at,
        "last_order_at": customer.last_order_at,
        "tag": customer.tag,
        "created_at": customer.created_at,
        "recent_orders": [
            {
                "id": order.id,
                "status": order.status,
                "total_amount": float(order.total_amount),
                "order_source": order.order_source,
                "delivery_address": order.delivery_address,
                "created_at": order.created_at,
            }
            for order in recent_orders
        ],
    }


def _get_owned_customer(db: Session, restaurant_id: int, customer_id: int) -> Customer:
    customer = db.query(Customer).filter(
        Customer.id == customer_id, Customer.restaurant_id == restaurant_id
    ).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer


@router.post("/customers/{customer_id}/blacklist")
def blacklist_customer(
    customer_id: int,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Manually blacklist a customer (owner override)."""
    customer = _get_owned_customer(db, restaurant_id, customer_id)
    customer.is_blacklisted = True
    db.commit()
    return {"id": customer.id, "is_blacklisted": True}


@router.delete("/customers/{customer_id}/blacklist")
def unblacklist_customer(
    customer_id: int,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Remove a customer from the blacklist and give them a clean slate."""
    customer = _get_owned_customer(db, restaurant_id, customer_id)
    customer.is_blacklisted = False
    customer.failed_deliveries = 0
    db.commit()
    return {"id": customer.id, "is_blacklisted": False, "failed_deliveries": 0}
