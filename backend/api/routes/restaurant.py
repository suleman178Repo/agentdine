"""Restaurant settings — profile + WhatsApp connection (owner-authenticated)."""
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.core.config import settings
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
    eod_discounts_enabled: bool | None = None                        # end-of-day clearance on/off
    eod_max_discount_pct: int | None = Field(default=None, ge=0, le=100)  # cap the deepest tier
    notification_phone: str | None = Field(default=None, max_length=20)  # owner's new-order alert number
    cuisine: str | None = Field(default=None, max_length=80)  # personalizes the AI waiter


class WhatsAppConnectRequest(BaseModel):
    phone_number_id: str = Field(min_length=3, max_length=50)
    whatsapp_token: str | None = None  # per-restaurant send token (optional)


class EmbeddedSignupRequest(BaseModel):
    code: str = Field(min_length=5)  # auth code from Meta's Embedded Signup popup


class SetupRequest(BaseModel):
    whatsapp_number: str = Field(min_length=7, max_length=30)  # managed-onboarding fallback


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
        "eod_discounts_enabled": r.eod_discounts_enabled,
        "eod_max_discount_pct": r.eod_max_discount_pct,
        "notification_phone": r.notification_phone,
        "cuisine": r.cuisine,
        "bot_tested_at": r.bot_tested_at.isoformat() if r.bot_tested_at else None,
        "whatsapp_setup_pending": bool(r.whatsapp_setup_request) and not r.phone_number_id,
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
    if data.eod_discounts_enabled is not None:
        restaurant.eod_discounts_enabled = data.eod_discounts_enabled
    if data.eod_max_discount_pct is not None:
        restaurant.eod_max_discount_pct = data.eod_max_discount_pct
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


@router.get("/whatsapp/es-config")
def embedded_signup_config(restaurant: Restaurant = Depends(get_current_restaurant)):
    """What the frontend needs to render Meta's 'Connect WhatsApp' button."""
    configured = bool(settings.META_APP_ID and settings.META_CONFIG_ID)
    return {
        "configured": configured,
        "app_id": settings.META_APP_ID if configured else None,
        "config_id": settings.META_CONFIG_ID if configured else None,
    }


@router.post("/whatsapp/embedded-signup")
def whatsapp_embedded_signup(
    data: EmbeddedSignupRequest,
    restaurant: Restaurant = Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    """
    Complete Meta Embedded Signup: the popup gave the frontend an auth `code`;
    we exchange it, discover the WABA + phone number, subscribe our app to its
    webhooks, register the number, and connect it to this restaurant.
    """
    if not (settings.META_APP_ID and settings.META_APP_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Embedded Signup is not configured on this server yet. Use the setup-request option instead.",
        )
    from backend.core.embedded_signup import complete_embedded_signup, EmbeddedSignupError

    try:
        result = complete_embedded_signup(data.code)
    except EmbeddedSignupError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc))

    taken = db.query(Restaurant).filter(
        Restaurant.phone_number_id == result["phone_number_id"],
        Restaurant.id != restaurant.id,
    ).first()
    if taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This WhatsApp number is already connected to another restaurant.",
        )

    restaurant.phone_number_id = result["phone_number_id"]
    restaurant.whatsapp_token = result["access_token"]
    restaurant.whatsapp_setup_request = None  # ES supersedes any manual request
    db.commit()
    logger.info("whatsapp_es_connected restaurant_id=%s phone_number_id=%s",
                restaurant.id, result["phone_number_id"])
    return {
        "status": "connected",
        "whatsapp_connected": True,
        "phone_number_id": result["phone_number_id"],
        "display_phone_number": result["display_phone_number"],
        "registered": result["registered"],
    }


@router.post("/whatsapp/request-setup")
def request_whatsapp_setup(
    data: SetupRequest,
    restaurant: Restaurant = Depends(get_current_restaurant),
    db: Session = Depends(get_db),
):
    """
    Managed-onboarding fallback: the owner leaves their WhatsApp number and the
    platform team connects it white-glove (used until Embedded Signup is
    approved by Meta, or for owners who prefer hand-holding).
    """
    restaurant.whatsapp_setup_request = data.whatsapp_number.strip()
    db.commit()
    logger.info("whatsapp_setup_requested restaurant_id=%s number=%s",
                restaurant.id, restaurant.whatsapp_setup_request)
    return {
        "status": "setup_requested",
        "whatsapp_number": restaurant.whatsapp_setup_request,
        "message": "We received your request. Your WhatsApp number will be connected within 24 hours.",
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
