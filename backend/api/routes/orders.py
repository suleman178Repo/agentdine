from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.db.models import Order, OrderItem, MenuItem, Inventory, Customer
from datetime import datetime
from backend.db.schemas import OrderCreate, OrderResponse

router = APIRouter()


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

        inventory = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id,
            Inventory.menu_item_id == item.menu_item_id
        ).first()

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

        # Recompute tag
        def _compute_tag(c):
            if (c.total_orders or 0) == 1:
                return "new"
            if (c.total_orders or 0) >= 10:
                return "vip"
            try:
                delta_days = (datetime.utcnow() - c.last_order_at).days if c.last_order_at else None
                if delta_days is not None and delta_days > 90:
                    return "inactive"
            except Exception:
                pass
            return "active"

        customer.tag = _compute_tag(customer)

        db.commit()
        db.refresh(new_order)
    except Exception:
        db.rollback()
        raise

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
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    orders = db.query(Order).filter(
        Order.restaurant_id == restaurant_id
    ).order_by(Order.created_at.desc()).all()

    result = []
    for order in orders:
        result.append({
            "id": order.id,
            "customer_phone": order.customer_phone,
            "status": order.status,
            "total_amount": float(order.total_amount),
            "order_source": order.order_source,
            "delivery_address": order.delivery_address,
            "created_at": order.created_at,
            "items_count": len(order.order_items)
        })

    return {"orders": result, "total": len(result)}