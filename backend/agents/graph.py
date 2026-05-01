from typing import Annotated, TypedDict, List, Optional
from langgraph.graph import StateGraph, END
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import logging

from backend.agents.waiter_agent import chat_with_waiter
from backend.agents.kitchen_agent import validate_order
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Customer

logger = logging.getLogger(__name__)

# Constants for customer tagging
VIP_ORDER_COUNT_THRESHOLD = 10
VIP_TOTAL_SPENT_THRESHOLD = 20000
INACTIVE_DAYS_THRESHOLD = 60

class AgentState(TypedDict):
    customer_phone: str
    message: str
    history: List[dict]
    menu: List[dict]
    reply: Optional[str]
    order_confirmed: Optional[dict]
    kitchen_validation: Optional[dict]
    order_saved: Optional[dict]
    db: Session

def determine_customer_tag(total_orders: int, total_spent: float, last_order_at: datetime | None) -> str:
    if total_orders >= VIP_ORDER_COUNT_THRESHOLD or total_spent >= VIP_TOTAL_SPENT_THRESHOLD:
        return "vip"
    if total_orders <= 1:
        return "new"
    if last_order_at and last_order_at < datetime.utcnow() - timedelta(days=INACTIVE_DAYS_THRESHOLD):
        return "inactive"
    return "active"

def waiter_node(state: AgentState) -> AgentState:
    """Waiter Agent handles conversation and identifies potential orders."""
    try:
        result = chat_with_waiter(state["message"], state["history"], state["menu"])
        return {
            **state,
            "reply": result["reply"],
            "order_confirmed": result["order_confirmed"],
            "history": result["conversation_history"]
        }
    except Exception as exc:
        logger.exception("waiter_node_failed phone=%s error=%s", state["customer_phone"], str(exc))
        raise

def kitchen_node(state: AgentState) -> AgentState:
    """Kitchen Agent validates the order against inventory if waiter confirmed it."""
    if not state["order_confirmed"]:
        return state

    try:
        kitchen_result = validate_order(state["order_confirmed"]["items"], state["db"])
        return {**state, "kitchen_validation": kitchen_result}
    except Exception as exc:
        logger.exception("kitchen_node_failed phone=%s error=%s", state["customer_phone"], str(exc))
        raise

def persistence_node(state: AgentState) -> AgentState:
    """Saves the order and updates customer profile if approved by kitchen."""
    kitchen_result = state["kitchen_validation"]
    if not kitchen_result or not kitchen_result["approved"]:
        return state

    db = state["db"]
    phone = state["customer_phone"]
    
    try:
        now = datetime.utcnow()
        customer = db.query(Customer).filter(Customer.phone == phone).first()
        if not customer:
            customer = Customer(
                phone=phone,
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
            customer_phone=phone,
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
        
        # Clear history after successful order
        return {**state, "order_saved": order_saved, "history": []}
    except Exception as exc:
        db.rollback()
        logger.exception("persistence_node_failed phone=%s error=%s", phone, str(exc))
        raise

def should_continue_to_kitchen(state: AgentState):
    """Conditional edge: Only go to kitchen if an order was confirmed."""
    if state["order_confirmed"]:
        return "kitchen"
    return END

def should_continue_to_persistence(state: AgentState):
    """Conditional edge: Only go to persistence if kitchen approved the order."""
    if state["kitchen_validation"] and state["kitchen_validation"]["approved"]:
        return "persistence"
    return END

# Build the Graph
workflow = StateGraph(AgentState)

workflow.add_node("waiter", waiter_node)
workflow.add_node("kitchen", kitchen_node)
workflow.add_node("persistence", persistence_node)

workflow.set_entry_point("waiter")

workflow.add_conditional_edges(
    "waiter",
    should_continue_to_kitchen,
    {
        "kitchen": "kitchen",
        END: END
    }
)

workflow.add_conditional_edges(
    "kitchen",
    should_continue_to_persistence,
    {
        "persistence": "persistence",
        END: END
    }
)

workflow.add_edge("persistence", END)

# Compile the graph
agent_app = workflow.compile()
