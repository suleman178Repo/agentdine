"""Conversations — the owner reads what their AI waiter says to customers."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, desc
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.db.models import ChatLog, Customer

router = APIRouter(prefix="/conversations", tags=["Conversations"])


@router.get("")
def list_conversations(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """One row per customer: last activity, message count, last line preview."""
    base = db.query(
        ChatLog.customer_phone,
        func.max(ChatLog.created_at).label("last_at"),
        func.count(ChatLog.id).label("message_count"),
    ).filter(ChatLog.restaurant_id == restaurant_id).group_by(ChatLog.customer_phone)

    total = base.count()
    rows = base.order_by(desc("last_at")).offset(offset).limit(limit).all()

    phones = [r[0] for r in rows]
    names = dict(db.query(Customer.phone, Customer.name).filter(
        Customer.restaurant_id == restaurant_id, Customer.phone.in_(phones)
    ).all()) if phones else {}

    conversations = []
    for phone, last_at, message_count in rows:
        last_msg = db.query(ChatLog).filter(
            ChatLog.restaurant_id == restaurant_id, ChatLog.customer_phone == phone
        ).order_by(ChatLog.created_at.desc(), ChatLog.id.desc()).first()
        conversations.append({
            "customer_phone": phone,
            "customer_name": names.get(phone),
            "message_count": int(message_count),
            "last_message_at": last_at.isoformat() if last_at else None,
            "last_message": (last_msg.content[:120] if last_msg else None),
            "last_direction": (last_msg.direction if last_msg else None),
        })
    return {"conversations": conversations, "total": total, "limit": limit, "offset": offset}


@router.get("/{customer_phone}")
def get_transcript(
    customer_phone: str,
    limit: int = Query(200, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Full chronological transcript with one customer."""
    base = db.query(ChatLog).filter(
        ChatLog.restaurant_id == restaurant_id,
        ChatLog.customer_phone == customer_phone,
    )
    total = base.count()
    if total == 0:
        raise HTTPException(status_code=404, detail="No conversation with this customer")

    messages = base.order_by(ChatLog.created_at.asc(), ChatLog.id.asc()).offset(offset).limit(limit).all()
    customer = db.query(Customer).filter(
        Customer.restaurant_id == restaurant_id, Customer.phone == customer_phone
    ).first()

    return {
        "customer_phone": customer_phone,
        "customer_name": customer.name if customer else None,
        "messages": [
            {
                "id": m.id,
                "direction": m.direction,  # "in" = customer, "out" = AI waiter
                "content": m.content,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in messages
        ],
        "total": total,
        "limit": limit,
        "offset": offset,
    }
