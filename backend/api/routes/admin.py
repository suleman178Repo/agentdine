"""
Platform admin API — the founders' panel.

Everything here is gated by the platform_admin role (created via
`python -m backend.create_admin`, never via public signup). This is the
cross-tenant view: signups, platform KPIs, per-restaurant activity, the managed
WhatsApp setup queue, and suspend/activate controls.
"""
import logging
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.db.models import Restaurant, User, Order, MenuItem
from backend.core.deps import get_platform_admin

router = APIRouter(prefix="/admin", tags=["Platform Admin"],
                   dependencies=[Depends(get_platform_admin)])
logger = logging.getLogger(__name__)


class AdminRestaurantUpdate(BaseModel):
    is_active: bool | None = None
    subscription_status: str | None = Field(default=None, max_length=20)  # trial|active|suspended
    subscription_plan: str | None = Field(default=None, max_length=30)
    # Managed WhatsApp onboarding: founders connect the number for the owner.
    phone_number_id: str | None = Field(default=None, max_length=50)
    whatsapp_token: str | None = None


@router.get("/overview")
def platform_overview(db: Session = Depends(get_db)):
    """Headline platform KPIs for the founder dashboard."""
    now = datetime.utcnow()
    day_ago, week_ago, month_ago = now - timedelta(days=1), now - timedelta(days=7), now - timedelta(days=30)

    total = db.query(Restaurant).count()
    active = db.query(Restaurant).filter(Restaurant.is_active == True).count()  # noqa: E712
    connected = db.query(Restaurant).filter(Restaurant.phone_number_id.isnot(None)).count()
    pending_setup = db.query(Restaurant).filter(
        Restaurant.whatsapp_setup_request.isnot(None),
        Restaurant.phone_number_id.is_(None),
    ).count()
    signups_7d = db.query(Restaurant).filter(Restaurant.created_at >= week_ago).count()

    orders_24h = db.query(Order).filter(Order.created_at >= day_ago).count()
    orders_7d = db.query(Order).filter(Order.created_at >= week_ago).count()
    orders_30d, gmv_30d = db.query(
        func.count(Order.id), func.coalesce(func.sum(Order.total_amount), 0)
    ).filter(Order.created_at >= month_ago).first()

    return {
        "restaurants": {
            "total": total,
            "active": active,
            "whatsapp_connected": connected,
            "pending_whatsapp_setup": pending_setup,
            "signups_7d": signups_7d,
        },
        "orders": {
            "last_24h": orders_24h,
            "last_7d": orders_7d,
            "last_30d": int(orders_30d or 0),
            "gmv_30d": round(float(gmv_30d or 0), 2),  # value processed through the platform
        },
        "generated_at": now.isoformat(),
    }


@router.get("/restaurants")
def list_restaurants(db: Session = Depends(get_db)):
    """Every tenant with the numbers founders care about."""
    month_ago = datetime.utcnow() - timedelta(days=30)

    stats = {
        rid: (int(cnt), float(rev or 0), last)
        for rid, cnt, rev, last in db.query(
            Order.restaurant_id, func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), 0), func.max(Order.created_at),
        ).filter(Order.created_at >= month_ago).group_by(Order.restaurant_id).all()
    }
    menu_counts = dict(db.query(MenuItem.restaurant_id, func.count(MenuItem.id))
                       .group_by(MenuItem.restaurant_id).all())
    owner_emails = {
        rid: email for rid, email in db.query(User.restaurant_id, User.email)
        .filter(User.role == "owner").all()
    }

    rows = []
    for r in db.query(Restaurant).order_by(Restaurant.created_at.desc()).all():
        orders_30d, revenue_30d, last_order_at = stats.get(r.id, (0, 0.0, None))
        rows.append({
            "id": r.id,
            "name": r.name,
            "slug": r.slug,
            "owner_email": owner_emails.get(r.id),
            "cuisine": r.cuisine,
            "is_active": r.is_active,
            "subscription_status": r.subscription_status,
            "subscription_plan": r.subscription_plan,
            "whatsapp_connected": bool(r.phone_number_id),
            "whatsapp_setup_pending": bool(r.whatsapp_setup_request) and not r.phone_number_id,
            "menu_items": int(menu_counts.get(r.id, 0)),
            "orders_30d": orders_30d,
            "revenue_30d": round(revenue_30d, 2),
            "last_order_at": last_order_at.isoformat() if last_order_at else None,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })
    return {"restaurants": rows, "total": len(rows)}


@router.get("/restaurants/{restaurant_id}")
def restaurant_detail(restaurant_id: int, db: Session = Depends(get_db)):
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    month_ago = datetime.utcnow() - timedelta(days=30)
    orders_30d, revenue_30d = db.query(
        func.count(Order.id), func.coalesce(func.sum(Order.total_amount), 0)
    ).filter(Order.restaurant_id == r.id, Order.created_at >= month_ago).first()
    users = db.query(User).filter(User.restaurant_id == r.id).all()

    return {
        "id": r.id,
        "name": r.name,
        "slug": r.slug,
        "cuisine": r.cuisine,
        "timezone": r.timezone,
        "currency": r.currency,
        "is_active": r.is_active,
        "subscription_status": r.subscription_status,
        "subscription_plan": r.subscription_plan,
        "phone_number_id": r.phone_number_id,
        "whatsapp_connected": bool(r.phone_number_id),
        "whatsapp_setup_request": r.whatsapp_setup_request,
        "notification_phone": r.notification_phone,
        "loyalty_threshold": r.loyalty_threshold,
        "loyalty_discount_pct": r.loyalty_discount_pct,
        "bot_tested_at": r.bot_tested_at.isoformat() if r.bot_tested_at else None,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "users": [{"id": u.id, "email": u.email, "role": u.role} for u in users],
        "orders_30d": int(orders_30d or 0),
        "revenue_30d": round(float(revenue_30d or 0), 2),
        "menu_items": db.query(MenuItem).filter(MenuItem.restaurant_id == r.id).count(),
    }


@router.patch("/restaurants/{restaurant_id}")
def update_restaurant_admin(
    restaurant_id: int,
    data: AdminRestaurantUpdate,
    db: Session = Depends(get_db),
):
    """Founder controls: suspend/activate, set plan, or complete a managed WhatsApp setup."""
    r = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Restaurant not found")

    if data.phone_number_id is not None:
        taken = db.query(Restaurant).filter(
            Restaurant.phone_number_id == data.phone_number_id,
            Restaurant.id != r.id,
        ).first()
        if taken:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                                detail="This WhatsApp number is already connected to another restaurant.")
        r.phone_number_id = data.phone_number_id
        r.whatsapp_setup_request = None  # managed setup completed
    if data.whatsapp_token is not None:
        r.whatsapp_token = data.whatsapp_token
    if data.is_active is not None:
        r.is_active = data.is_active
    if data.subscription_status is not None:
        r.subscription_status = data.subscription_status
    if data.subscription_plan is not None:
        r.subscription_plan = data.subscription_plan

    db.commit()
    db.refresh(r)
    logger.info("admin_restaurant_updated restaurant_id=%s active=%s status=%s",
                r.id, r.is_active, r.subscription_status)
    return {
        "id": r.id,
        "is_active": r.is_active,
        "subscription_status": r.subscription_status,
        "subscription_plan": r.subscription_plan,
        "whatsapp_connected": bool(r.phone_number_id),
    }


@router.get("/setup-requests")
def whatsapp_setup_queue(db: Session = Depends(get_db)):
    """The managed-onboarding queue: owners waiting for us to connect WhatsApp."""
    rows = db.query(Restaurant).filter(
        Restaurant.whatsapp_setup_request.isnot(None),
        Restaurant.phone_number_id.is_(None),
    ).order_by(Restaurant.created_at.asc()).all()
    owner_emails = {
        rid: email for rid, email in db.query(User.restaurant_id, User.email)
        .filter(User.role == "owner").all()
    }
    return {"requests": [
        {
            "restaurant_id": r.id,
            "restaurant_name": r.name,
            "owner_email": owner_emails.get(r.id),
            "whatsapp_number": r.whatsapp_setup_request,
            "requested_since": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ], "total": len(rows)}
