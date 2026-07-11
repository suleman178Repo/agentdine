"""
Analytics API - the Manager Agent's data surfaced for the owner dashboard.

These endpoints are read-only and back Suleman's Next.js dashboard. Descriptive
analytics hit PostgreSQL directly; the Prophet-backed forecast endpoints are
cached in Redis because a forecast does not change within the day and fitting a
model per menu item is comparatively expensive.
"""
import json
import logging

import redis
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.core.config import settings
from backend.core.deps import get_current_restaurant_id
from backend.db.database import get_db
from backend.agents import manager_agent

router = APIRouter(prefix="/analytics", tags=["Analytics"])
logger = logging.getLogger(__name__)

redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
FORECAST_CACHE_TTL_SECONDS = 1800  # 30 min; forecasts are stable intra-day
CACHE_PREFIX = "agentdine:analytics:"


def _cached(key: str, builder):
    """Return cached JSON under `key`, else build, cache, and return."""
    full_key = f"{CACHE_PREFIX}{key}"
    try:
        hit = redis_client.get(full_key)
        if hit:
            return json.loads(hit)
    except Exception as exc:
        logger.warning("analytics_cache_read_failed key=%s error=%s", key, str(exc))

    value = builder()

    try:
        redis_client.set(full_key, json.dumps(value), ex=FORECAST_CACHE_TTL_SECONDS)
    except Exception as exc:
        logger.warning("analytics_cache_write_failed key=%s error=%s", key, str(exc))
    return value


@router.get("/summary")
def get_summary(
    days: int = Query(30, ge=1, le=365),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return manager_agent.sales_summary(db, restaurant_id, days)


@router.get("/sales-timeseries")
def get_sales_timeseries(
    days: int = Query(30, ge=1, le=365),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return {"days": days, "series": manager_agent.sales_timeseries(db, restaurant_id, days)}


@router.get("/top-items")
def get_top_items(
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(10, ge=1, le=50),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return {"days": days, "items": manager_agent.top_items(db, restaurant_id, days, limit)}


@router.get("/peak-hours")
def get_peak_hours(
    days: int = Query(30, ge=1, le=365),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return {"days": days, "hours": manager_agent.peak_hours(db, restaurant_id, days)}


@router.get("/low-stock")
def get_low_stock(
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return {"alerts": manager_agent.low_stock_alerts(db, restaurant_id)}


@router.get("/pairings/{menu_item_id}")
def get_pairings(
    menu_item_id: int,
    limit: int = Query(3, ge=1, le=10),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Frequently-bought-together items (market basket) for upselling."""
    return {
        "menu_item_id": menu_item_id,
        "pairings": manager_agent.frequently_bought_together(db, restaurant_id, menu_item_id, limit),
    }


@router.get("/feedback")
def get_feedback(
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(20, ge=1, le=100),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return {
        "summary": manager_agent.feedback_summary(db, restaurant_id, days),
        "recent": manager_agent.recent_feedback(db, restaurant_id, limit),
    }


@router.get("/forecast/{menu_item_id}")
def get_forecast(
    menu_item_id: int,
    horizon: int = Query(7, ge=1, le=30),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return _cached(
        f"{restaurant_id}:forecast:{menu_item_id}:{horizon}",
        lambda: manager_agent.forecast_item_demand(db, restaurant_id, menu_item_id, horizon),
    )


@router.get("/prep-brief")
def get_prep_brief(
    horizon: int = Query(1, ge=1, le=14),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    return _cached(
        f"{restaurant_id}:prep-brief:{horizon}",
        lambda: manager_agent.daily_prep_brief(db, restaurant_id, horizon),
    )
