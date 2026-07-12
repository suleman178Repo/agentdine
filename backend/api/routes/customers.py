from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.core.customer_tags import determine_customer_tag
from backend.db.models import Customer, Order

router = APIRouter()


@router.get("/customers")
def get_customers(
    limit: int = Query(200, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    sort: str = Query("recent", pattern="^(recent|orders|spent)$",
                      description="recent = last order; orders = most orders; spent = biggest spenders"),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    base = db.query(Customer).filter(Customer.restaurant_id == restaurant_id)
    total = base.count()
    order_by = {
        "recent": Customer.last_order_at.desc().nullslast(),
        "orders": Customer.total_orders.desc().nullslast(),
        "spent": Customer.total_spent.desc().nullslast(),
    }[sort]
    customers = base.order_by(order_by).offset(offset).limit(limit).all()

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

    return {"customers": result, "total": total, "limit": limit, "offset": offset}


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
