"""
Promotions API - end-of-day clearance discounts.

Surfaces the Manager Agent's perishable-clearance plan and can broadcast the
deal to recent customers over WhatsApp. Broadcasting defaults to a dry run so an
operator always previews recipients and copy before anything is actually sent.
"""
import logging
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.core.deps import get_current_restaurant_id
from backend.db.database import get_db
from backend.db.models import Customer
from backend.agents import manager_agent
from backend.api.routes.webhook import send_whatsapp_reply

router = APIRouter(prefix="/promotions", tags=["Promotions"])
logger = logging.getLogger(__name__)


class BroadcastRequest(BaseModel):
    dry_run: bool = True          # preview only unless explicitly disabled
    days_active: int = 30         # target customers who ordered within N days
    limit: int = 100              # cap recipients


@router.get("/eod-discounts")
def get_eod_discounts(
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Recommended end-of-day discounts + a ready-to-send broadcast message."""
    return manager_agent.eod_discount_plan(db, restaurant_id)


@router.post("/eod-broadcast")
def eod_broadcast(
    req: BroadcastRequest,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    plan = manager_agent.eod_discount_plan(db, restaurant_id)
    if not plan["discounts"]:
        return {"status": "no_discounts", "sent": 0, "recipients": []}

    since = datetime.utcnow() - timedelta(days=req.days_active)
    customers = (
        db.query(Customer)
        .filter(
            Customer.restaurant_id == restaurant_id,
            Customer.is_blacklisted == False,  # noqa: E712 — never market to blocked customers
            Customer.last_order_at.isnot(None),
            Customer.last_order_at >= since,
        )
        .order_by(Customer.last_order_at.desc())
        .limit(req.limit)
        .all()
    )
    recipients = [c.phone for c in customers]
    message = plan["broadcast_message"]

    if req.dry_run:
        return {
            "status": "dry_run",
            "would_send": len(recipients),
            "recipients": recipients,
            "message": message,
        }

    sent = 0
    failed = 0
    for phone in recipients:
        try:
            send_whatsapp_reply(phone, message)
            sent += 1
        except Exception as exc:
            failed += 1
            logger.warning("eod_broadcast_send_failed phone=%s error=%s", phone, str(exc))

    logger.info("eod_broadcast_done sent=%s failed=%s", sent, failed)
    return {"status": "sent", "sent": sent, "failed": failed, "recipient_count": len(recipients)}
