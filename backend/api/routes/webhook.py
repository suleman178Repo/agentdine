from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from backend.db.database import get_db
from backend.db.models import MenuItem, Inventory
from backend.agents.waiter_agent import chat_with_waiter

router = APIRouter()

# Temporary in-memory session store
# We will replace this with Redis later
sessions = {}


class ChatMessage(BaseModel):
    customer_phone: str
    message: str


@router.post("/chat")
def chat(data: ChatMessage, db: Session = Depends(get_db)):
    # Get conversation history for this customer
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

    # Send message to Waiter Agent
    result = chat_with_waiter(data.message, history, menu)

    # Update session history
    sessions[data.customer_phone] = result["conversation_history"]

    return {
        "reply": result["reply"],
        "order_confirmed": result["order_confirmed"]
    }