from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.db.database import get_db
from backend.db.models import Order, OrderItem, MenuItem, Inventory
from backend.db.schemas import OrderCreate, OrderResponse

router = APIRouter()


@router.post("/orders", response_model=OrderResponse)
def create_order(order_data: OrderCreate, db: Session = Depends(get_db)):
    total_amount = 0
    validated_items = []

    # Step 1 - Validate each item and check inventory
    for item in order_data.items:
        menu_item = db.query(MenuItem).filter(
            MenuItem.id == item.menu_item_id,
            MenuItem.is_available == True
        ).first()

        if not menu_item:
            raise HTTPException(
                status_code=404,
                detail=f"Menu item {item.menu_item_id} not found or unavailable"
            )

        inventory = db.query(Inventory).filter(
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

    # Step 2 - Create the order
    new_order = Order(
        customer_phone=order_data.customer_phone,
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
            order_id=new_order.id,
            menu_item_id=validated["menu_item"].id,
            quantity=validated["quantity"],
            customization=validated["customization"],
            price=validated["price"]
        )
        db.add(order_item)

        # Deduct from inventory
        validated["inventory"].quantity_available -= validated["quantity"]

    db.commit()
    db.refresh(new_order)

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
def get_orders(db: Session = Depends(get_db)):
    orders = db.query(Order).order_by(Order.created_at.desc()).all()

    result = []
    for order in orders:
        result.append({
            "id": order.id,
            "customer_phone": order.customer_phone,
            "status": order.status,
            "total_amount": float(order.total_amount),
            "order_source": order.order_source,
            "created_at": order.created_at,
            "items_count": len(order.order_items)
        })

    return {"orders": result, "total": len(result)}