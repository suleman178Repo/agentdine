from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from backend.db.database import get_db
from backend.db.models import MenuItem, Inventory, Order, OrderItem
from backend.agents.waiter_agent import chat_with_waiter
from backend.agents.kitchen_agent import validate_order

router = APIRouter()

sessions = {}


class ChatMessage(BaseModel):
    customer_phone: str
    message: str


@router.post("/chat")
def chat(data: ChatMessage, db: Session = Depends(get_db)):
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

    # Waiter Agent processes the message
    result = chat_with_waiter(data.message, history, menu)
    sessions[data.customer_phone] = result["conversation_history"]

    # If order is confirmed, Kitchen Agent validates it
    kitchen_result = None
    order_saved = None

    if result["order_confirmed"]:
        kitchen_result = validate_order(
            result["order_confirmed"]["items"], db
        )

        # If Kitchen Agent approves, save order to database
        if kitchen_result["approved"]:
            new_order = Order(
                customer_phone=data.customer_phone,
                status="confirmed",
                total_amount=kitchen_result["total_amount"]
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
                "total_amount": kitchen_result["total_amount"],
                "status": "confirmed"
            }

            # Clear session after successful order
            sessions[data.customer_phone] = []

    return {
        "reply": result["reply"],
        "order_confirmed": result["order_confirmed"],
        "kitchen_validation": kitchen_result,
        "order_saved": order_saved
    }