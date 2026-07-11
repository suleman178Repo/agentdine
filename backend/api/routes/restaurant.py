"""Restaurant settings — profile + WhatsApp connection (owner-authenticated)."""
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.db.models import Restaurant
from backend.core.deps import get_current_restaurant

router = APIRouter(prefix="/restaurant", tags=["Restaurant"])
logger = logging.getLogger(__name__)


class RestaurantProfileUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    timezone: str | None = Field(default=None, max_length=50)
    currency: str | None = Field(default=None, max_length=10)
    loyalty_threshold: int | None = Field(default=None, ge=0)      # 0 disables loyalty
    loyalty_discount_pct: int | None = Field(default=None, ge=0, le=100)
    notification_phone: str | None = Field(default=None, max_length=20)  # owner's new-order alert number
    cuisine: str | None = Field(default=None, max_length=80)  # personalizes the AI waiter


class WhatsAppConnectRequest(BaseModel):
    phone_number_id: str = Field(min_length=3, max_length=50)
    whatsapp_token: str | None = None  # per-restaurant send token (optional)


def _serialize(r: Restaurant) -> dict:
    return {
        "id": r.id,
        "name": r.name,
        "slug": r.slug,
        "timezone": r.timezone,
        "currency": r.currency,
        "phone_number_id": r.phone_number_id,
        "whatsapp_connected": bool(r.phone_number_id),
        "subscription_status": r.subscription_status,
        "subscription_plan": r.subscription_plan,
        "loyalty_threshold": r.loyalty_threshold,
        "loyalty_discount_pct": r.loyalty_discount_pct,
        "notification_phone": r.notification_phone,
        "cuisine": r.cuisine,
        "bot_tested_at": r.bot_tested_at.isoformat() if r.bot_tested_at else None,
    }


@router.get("")
def get_restaurant(restaurant: Restaurant = Depends(get_current_restaurant)):
    return _serialize(restaurant)


@router.patch("")
def update_restaurant(
    data: RestaurantProfileUpdate,
    restaurant: Restaurant = Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    if data.name is not None:
        restaurant.name = data.name.strip()
    if data.timezone is not None:
        restaurant.timezone = data.timezone
    if data.currency is not None:
        restaurant.currency = data.currency
    if data.loyalty_threshold is not None:
        restaurant.loyalty_threshold = data.loyalty_threshold
    if data.loyalty_discount_pct is not None:
        restaurant.loyalty_discount_pct = data.loyalty_discount_pct
    if data.notification_phone is not None:
        restaurant.notification_phone = data.notification_phone.strip() or None
    if data.cuisine is not None:
        restaurant.cuisine = data.cuisine.strip() or None
    db.commit()
    db.refresh(restaurant)
    return _serialize(restaurant)


@router.get("/onboarding")
def onboarding_status(
    restaurant: Restaurant = Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    """
    Guided-onboarding checklist. The dashboard renders this as a wizard with a
    progress bar: profile -> menu -> test the bot -> connect WhatsApp -> live.
    """
    from backend.db.models import MenuItem
    menu_count = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant.id,
        MenuItem.is_available == True,  # noqa: E712
    ).count()

    steps = [
        {
            "key": "profile",
            "title": "Restaurant profile",
            "done": bool(restaurant.cuisine),
            "hint": "Set your cuisine so your AI waiter introduces your restaurant correctly.",
        },
        {
            "key": "menu",
            "title": "Add your menu",
            "done": menu_count > 0,
            "hint": "Add items manually or paste your whole menu into the AI importer.",
        },
        {
            "key": "bot_test",
            "title": "Test your AI waiter",
            "done": restaurant.bot_tested_at is not None,
            "hint": "Chat with your own bot in the sandbox before customers do.",
        },
        {
            "key": "whatsapp",
            "title": "Connect WhatsApp",
            "done": bool(restaurant.phone_number_id),
            "hint": "Link your WhatsApp Business number so customers can order.",
        },
    ]
    completed = sum(1 for s in steps if s["done"])
    return {
        "steps": steps,
        "completed": completed,
        "total": len(steps),
        "progress_pct": round(100 * completed / len(steps)),
        "is_live": bool(restaurant.phone_number_id) and menu_count > 0,
        "menu_items": menu_count,
    }


@router.patch("/whatsapp")
def connect_whatsapp(
    data: WhatsAppConnectRequest,
    restaurant: Restaurant = Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    """
    Connect this restaurant's WhatsApp Business number. After this, any customer
    message arriving on `phone_number_id` is routed to this restaurant's agents.
    """
    taken = db.query(Restaurant).filter(
        Restaurant.phone_number_id == data.phone_number_id,
        Restaurant.id != restaurant.id,
    ).first()
    if taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This WhatsApp number is already connected to another restaurant.",
        )

    restaurant.phone_number_id = data.phone_number_id
    if data.whatsapp_token is not None:
        restaurant.whatsapp_token = data.whatsapp_token
    db.commit()
    db.refresh(restaurant)
    logger.info("whatsapp_connected restaurant_id=%s phone_number_id=%s", restaurant.id, data.phone_number_id)
    return {"status": "connected", "phone_number_id": restaurant.phone_number_id, "whatsapp_connected": True}
