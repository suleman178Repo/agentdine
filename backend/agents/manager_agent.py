"""
Manager Agent - backend business intelligence (tenant-scoped).

Unlike the Waiter (LLM-driven) this agent is pure data: it reads a single
restaurant's order history from PostgreSQL and turns it into analytics - sales
summaries, top sellers, peak hours, low-stock alerts - plus Prophet-based demand
forecasting that produces a daily preparation brief for the owner.

Every function takes `restaurant_id` and filters strictly by it, so one
restaurant's analytics can never include another restaurant's data.
"""
import logging
import os
from contextlib import contextmanager
from datetime import datetime, timedelta

import pandas as pd
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.db.models import MenuItem, Inventory, Order, OrderItem, Feedback, Restaurant

logger = logging.getLogger(__name__)

# Prophet / cmdstanpy are noisy; keep their chatter out of our logs.
logging.getLogger("prophet").setLevel(logging.WARNING)
logging.getLogger("cmdstanpy").setLevel(logging.WARNING)

# Minimum distinct days of history before Prophet forecasting is meaningful.
MIN_HISTORY_DAYS = 14


def _ensure_prophet_backend() -> None:
    """
    The Prophet wheel ships a *prebuilt* model binary (prophet_model.bin) plus a
    runtime-only CmdStan bundle. cmdstanpy's path validation refuses that bundle
    because it has no `makefile`, even though nothing is ever compiled. Touching
    an empty makefile satisfies the check so forecasting works on any fresh
    `pip install` without downloading/compiling CmdStan. Safe no-op if already
    present or if the layout differs.
    """
    try:
        import glob
        import prophet
        base = os.path.join(os.path.dirname(prophet.__file__), "stan_model")
        for cmdstan_dir in glob.glob(os.path.join(base, "cmdstan-*")):
            makefile = os.path.join(cmdstan_dir, "makefile")
            if os.path.isdir(cmdstan_dir) and not os.path.exists(makefile):
                open(makefile, "a").close()
                logger.info("prophet_backend_patched makefile=%s", makefile)
    except Exception as exc:  # never let this block the app from starting
        logger.warning("prophet_backend_patch_skipped error=%s", str(exc))


_ensure_prophet_backend()


@contextmanager
def _suppress_stan_output():
    """Prophet's Stan backend writes progress to the C-level stdout/stderr."""
    with open(os.devnull, "w") as devnull:
        old_out, old_err = os.dup(1), os.dup(2)
        try:
            os.dup2(devnull.fileno(), 1)
            os.dup2(devnull.fileno(), 2)
            yield
        finally:
            os.dup2(old_out, 1)
            os.dup2(old_err, 2)
            os.close(old_out)
            os.close(old_err)


# --------------------------------------------------------------------------- #
# Descriptive analytics
# --------------------------------------------------------------------------- #
def sales_summary(db: Session, restaurant_id: int, days: int = 30) -> dict:
    """Headline KPIs for the last `days` days."""
    since = datetime.utcnow() - timedelta(days=days)
    order_count, revenue = db.query(
        func.count(Order.id),
        func.coalesce(func.sum(Order.total_amount), 0),
    ).filter(Order.restaurant_id == restaurant_id, Order.created_at >= since).first()
    order_count = int(order_count or 0)
    revenue = float(revenue or 0)
    avg_order = round(revenue / order_count, 2) if order_count else 0.0

    items_sold = db.query(func.coalesce(func.sum(OrderItem.quantity), 0)).join(
        Order, OrderItem.order_id == Order.id
    ).filter(Order.restaurant_id == restaurant_id, Order.created_at >= since).scalar()

    return {
        "window_days": days,
        "total_orders": order_count,
        "total_revenue": round(revenue, 2),
        "average_order_value": avg_order,
        "items_sold": int(items_sold or 0),
    }


def sales_timeseries(db: Session, restaurant_id: int, days: int = 30) -> list:
    """Daily revenue + order count, gap-filled so the chart has no holes."""
    since = (datetime.utcnow() - timedelta(days=days)).date()
    rows = db.query(
        func.date(Order.created_at).label("day"),
        func.count(Order.id),
        func.coalesce(func.sum(Order.total_amount), 0),
    ).filter(
        Order.restaurant_id == restaurant_id, func.date(Order.created_at) >= since
    ).group_by("day").order_by("day").all()

    by_day = {(r[0] if isinstance(r[0], str) else r[0].isoformat()): (int(r[1]), float(r[2])) for r in rows}
    series = []
    for i in range(days + 1):
        d = (since + timedelta(days=i)).isoformat()
        orders, revenue = by_day.get(d, (0, 0.0))
        series.append({"date": d, "orders": orders, "revenue": round(revenue, 2)})
    return series


def top_items(db: Session, restaurant_id: int, days: int = 30, limit: int = 10) -> list:
    """Best-selling menu items by quantity in the window."""
    since = datetime.utcnow() - timedelta(days=days)
    rows = db.query(
        MenuItem.id,
        MenuItem.name,
        MenuItem.category,
        func.sum(OrderItem.quantity).label("qty"),
        func.sum(OrderItem.quantity * OrderItem.price).label("revenue"),
    ).join(OrderItem, OrderItem.menu_item_id == MenuItem.id).join(
        Order, OrderItem.order_id == Order.id
    ).filter(
        Order.restaurant_id == restaurant_id, Order.created_at >= since
    ).group_by(
        MenuItem.id, MenuItem.name, MenuItem.category
    ).order_by(func.sum(OrderItem.quantity).desc()).limit(limit).all()

    return [
        {
            "menu_item_id": r[0],
            "name": r[1],
            "category": r[2],
            "quantity_sold": int(r[3] or 0),
            "revenue": round(float(r[4] or 0), 2),
        }
        for r in rows
    ]


def frequently_bought_together(db: Session, restaurant_id: int, menu_item_id: int, limit: int = 3) -> list:
    """
    Market-basket analysis: items that most often appear in the same order as the
    given item. Powers data-driven upselling ("customers who bought X also
    bought Y"). Only in-stock, available items of THIS restaurant are returned.
    """
    oi_self = OrderItem
    oi_other = OrderItem.__table__.alias("oi_other")

    rows = db.query(
        MenuItem.id,
        MenuItem.name,
        MenuItem.category,
        func.count(func.distinct(oi_self.order_id)).label("together"),
    ).select_from(oi_self).join(
        oi_other,
        (oi_self.order_id == oi_other.c.order_id) & (oi_self.menu_item_id != oi_other.c.menu_item_id),
    ).join(MenuItem, MenuItem.id == oi_other.c.menu_item_id).join(
        Inventory, Inventory.menu_item_id == MenuItem.id
    ).filter(
        oi_self.restaurant_id == restaurant_id,
        oi_self.menu_item_id == menu_item_id,
        MenuItem.restaurant_id == restaurant_id,
        MenuItem.is_available == True,  # noqa: E712
        Inventory.quantity_available > 0,
    ).group_by(MenuItem.id, MenuItem.name, MenuItem.category).order_by(
        func.count(func.distinct(oi_self.order_id)).desc()
    ).limit(limit).all()

    return [
        {"menu_item_id": r[0], "name": r[1], "category": r[2], "times_bought_together": int(r[3])}
        for r in rows
    ]


def peak_hours(db: Session, restaurant_id: int, days: int = 30) -> list:
    """
    Order volume by hour of day - drives staffing insight. Hours are in the
    RESTAURANT'S local timezone (timestamps are stored UTC; a Karachi owner's
    1pm lunch rush must show as 13:00, not 08:00).
    """
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    tz = (restaurant.timezone if restaurant and restaurant.timezone else "Asia/Karachi")

    since = datetime.utcnow() - timedelta(days=days)
    # created_at is a naive UTC timestamp: tag it UTC, then shift to local.
    local_ts = func.timezone(tz, func.timezone("UTC", Order.created_at))
    rows = db.query(
        func.extract("hour", local_ts).label("hour"),
        func.count(Order.id),
    ).filter(
        Order.restaurant_id == restaurant_id, Order.created_at >= since
    ).group_by("hour").order_by("hour").all()
    counts = {int(r[0]): int(r[1]) for r in rows}
    return [{"hour": h, "orders": counts.get(h, 0)} for h in range(24)]


def low_stock_alerts(db: Session, restaurant_id: int) -> list:
    """Items at or below their low-stock threshold."""
    rows = db.query(MenuItem, Inventory).join(
        Inventory, Inventory.menu_item_id == MenuItem.id
    ).filter(
        MenuItem.restaurant_id == restaurant_id,
        Inventory.quantity_available <= Inventory.low_stock_threshold,
    ).order_by(Inventory.quantity_available.asc()).all()
    return [
        {
            "menu_item_id": mi.id,
            "name": mi.name,
            "category": mi.category,
            "quantity_available": inv.quantity_available,
            "low_stock_threshold": inv.low_stock_threshold,
            "out_of_stock": inv.quantity_available <= 0,
        }
        for mi, inv in rows
    ]


# --------------------------------------------------------------------------- #
# End-of-day discounts (perishable clearance)
# --------------------------------------------------------------------------- #
# Discount tiers keyed by "days of cover" = current stock / average daily sales.
DISCOUNT_TIERS = [
    (3.0, 30),  # > 3 days of stock -> 30% off
    (2.0, 20),  # 2-3 days          -> 20% off
    (1.0, 10),  # 1-2 days          -> 10% off
]


def _avg_daily_sales(db: Session, restaurant_id: int, menu_item_id: int, days: int = 30) -> float:
    """
    Sales velocity over the window — but divided by the item's ACTUAL selling
    lifetime when shorter. A new item that sold 15 units in its 5 days on the
    menu moves at 3/day, not 0.5/day; otherwise fresh items look overstocked
    and get discounted for no reason.
    """
    since = datetime.utcnow() - timedelta(days=days)
    total, first_sale = db.query(
        func.coalesce(func.sum(OrderItem.quantity), 0),
        func.min(Order.created_at),
    ).join(Order, OrderItem.order_id == Order.id).filter(
        Order.restaurant_id == restaurant_id,
        OrderItem.menu_item_id == menu_item_id,
        Order.created_at >= since,
    ).first()

    if not total:
        return 0.0
    effective_days = days
    if first_sale:
        effective_days = min(days, max(1, (datetime.utcnow() - first_sale).days + 1))
    return float(total) / effective_days


def eod_discount_plan(db: Session, restaurant_id: int, days: int = 30) -> dict:
    """
    Recommend end-of-day clearance discounts on perishable items that are
    overstocked relative to how fast they sell. Shelf-stable drinks are excluded.
    Owner controls: can disable entirely or cap the maximum discount depth.
    """
    restaurant = db.query(Restaurant).filter(Restaurant.id == restaurant_id).first()
    enabled = restaurant.eod_discounts_enabled if restaurant else True
    max_pct = restaurant.eod_max_discount_pct if restaurant else 30

    if not enabled or max_pct <= 0:
        return {
            "generated_at": datetime.utcnow().isoformat(),
            "enabled": False,
            "item_count": 0,
            "discounts": [],
            "broadcast_message": None,
        }

    items = db.query(MenuItem, Inventory).join(
        Inventory, Inventory.menu_item_id == MenuItem.id
    ).filter(
        MenuItem.restaurant_id == restaurant_id,
        MenuItem.is_available == True,  # noqa: E712
        MenuItem.is_perishable == True,  # noqa: E712
        Inventory.quantity_available > 0,
    ).all()

    discounts = []
    for mi, inv in items:
        daily = _avg_daily_sales(db, restaurant_id, mi.id, days)
        if daily <= 0:  # no sales history -> can't judge overstock; skip
            continue
        days_cover = inv.quantity_available / daily

        discount_pct = 0
        for threshold, pct in DISCOUNT_TIERS:
            if days_cover >= threshold:
                discount_pct = min(pct, max_pct)  # owner's cap always wins
                break
        if discount_pct == 0:
            continue

        original = float(mi.price)
        discounted = round(original * (1 - discount_pct / 100), 2)
        discounts.append({
            "menu_item_id": mi.id,
            "name": mi.name,
            "category": mi.category,
            "quantity_available": inv.quantity_available,
            "avg_daily_sales": round(daily, 2),
            "days_of_cover": round(days_cover, 1),
            "original_price": original,
            "discount_pct": discount_pct,
            "discounted_price": discounted,
        })

    discounts.sort(key=lambda d: d["discount_pct"], reverse=True)
    return {
        "generated_at": datetime.utcnow().isoformat(),
        "enabled": True,
        "item_count": len(discounts),
        "discounts": discounts,
        "broadcast_message": eod_broadcast_message(discounts),
    }


def eod_broadcast_message(discounts: list) -> str | None:
    """Roman-Urdu promotional broadcast advertising today's clearance deals."""
    if not discounts:
        return None
    lines = [
        "🌙 *Aaj ki Special Deals!* End-of-day discount, jab tak stock hai:",
        "",
    ]
    for d in discounts:
        lines.append(
            f"• {d['name']}: Rs.{d['original_price']:.0f} → *Rs.{d['discounted_price']:.0f}* "
            f"({d['discount_pct']}% off)"
        )
    lines += ["", "Order karne ke liye abhi message karein! 🛵"]
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# Customer feedback analytics
# --------------------------------------------------------------------------- #
def feedback_summary(db: Session, restaurant_id: int, days: int = 30) -> dict:
    """Average rating, response count, and rating/sentiment distribution."""
    since = datetime.utcnow() - timedelta(days=days)
    scope = (Feedback.restaurant_id == restaurant_id, Feedback.created_at >= since)

    total = db.query(Feedback).filter(*scope).count()
    avg = db.query(func.avg(Feedback.rating)).filter(*scope, Feedback.rating.isnot(None)).scalar()

    dist = {str(i): 0 for i in range(1, 6)}
    for rating, count in db.query(Feedback.rating, func.count(Feedback.id)).filter(
        *scope, Feedback.rating.isnot(None)
    ).group_by(Feedback.rating).all():
        dist[str(int(rating))] = int(count)

    sentiment = {"positive": 0, "neutral": 0, "negative": 0}
    for sent, count in db.query(Feedback.sentiment, func.count(Feedback.id)).filter(
        *scope, Feedback.sentiment.isnot(None)
    ).group_by(Feedback.sentiment).all():
        if sent in sentiment:
            sentiment[sent] = int(count)

    return {
        "window_days": days,
        "total_responses": total,
        "average_rating": round(float(avg), 2) if avg is not None else None,
        "rating_distribution": dist,
        "sentiment_distribution": sentiment,
    }


def recent_feedback(db: Session, restaurant_id: int, limit: int = 20) -> list:
    """Most recent feedback entries for the dashboard feed."""
    rows = db.query(Feedback).filter(
        Feedback.restaurant_id == restaurant_id
    ).order_by(Feedback.created_at.desc()).limit(limit).all()
    return [
        {
            "id": f.id,
            "order_id": f.order_id,
            "customer_phone": f.customer_phone,
            "rating": f.rating,
            "sentiment": f.sentiment,
            "comment": f.comment,
            "created_at": f.created_at.isoformat() if f.created_at else None,
        }
        for f in rows
    ]


# --------------------------------------------------------------------------- #
# Predictive analytics (Prophet)
# --------------------------------------------------------------------------- #
def _daily_quantity_frame(db: Session, restaurant_id: int, menu_item_id: int) -> "pd.DataFrame":
    """Prophet-shaped frame (ds, y) of daily quantity sold for one item."""
    rows = db.query(
        func.date(Order.created_at).label("day"),
        func.sum(OrderItem.quantity),
    ).join(Order, OrderItem.order_id == Order.id).filter(
        Order.restaurant_id == restaurant_id,
        OrderItem.menu_item_id == menu_item_id,
    ).group_by("day").order_by("day").all()

    if not rows:
        return pd.DataFrame(columns=["ds", "y"])

    df = pd.DataFrame(rows, columns=["ds", "y"])
    df["ds"] = pd.to_datetime(df["ds"])
    df["y"] = df["y"].astype(float)
    # Gap-fill missing days with 0 sales so seasonality is learned correctly.
    full = pd.date_range(df["ds"].min(), df["ds"].max(), freq="D")
    df = df.set_index("ds").reindex(full, fill_value=0).rename_axis("ds").reset_index()
    return df


def _weekday_average_forecast(df: "pd.DataFrame", horizon_days: int) -> list:
    """
    Cheap, dependable fallback forecaster: average sales per weekday over the
    history. Used when Prophet fails so the prep brief NEVER 500s.
    """
    frame = df.copy()
    frame["weekday"] = frame["ds"].dt.weekday
    weekday_means = frame.groupby("weekday")["y"].mean()
    overall = float(frame["y"].mean() or 0)

    out = []
    start = frame["ds"].max()
    for i in range(1, horizon_days + 1):
        day = start + pd.Timedelta(days=i)
        mean = float(weekday_means.get(day.weekday(), overall))
        out.append({
            "date": day.date().isoformat(),
            "predicted_quantity": max(0, round(mean)),
            "lower": max(0, round(mean * 0.5)),
            "upper": max(0, round(mean * 1.5)),
        })
    return out


def forecast_item_demand(db: Session, restaurant_id: int, menu_item_id: int, horizon_days: int = 7) -> dict:
    """Forecast daily demand for one item over the next `horizon_days`."""
    menu_item = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant_id, MenuItem.id == menu_item_id
    ).first()
    name = menu_item.name if menu_item else f"item {menu_item_id}"

    df = _daily_quantity_frame(db, restaurant_id, menu_item_id)
    if len(df) < MIN_HISTORY_DAYS:
        return {
            "menu_item_id": menu_item_id,
            "name": name,
            "status": "insufficient_history",
            "history_days": len(df),
            "forecast": [],
        }

    # Prophet first; if it fails for ANY reason (env, solver, weird data) fall
    # back to a weekday-average model rather than erroring the whole brief.
    try:
        from prophet import Prophet  # imported lazily; heavy import

        model = Prophet(
            weekly_seasonality=True,
            daily_seasonality=False,
            yearly_seasonality=False,
            seasonality_mode="additive",
        )
        with _suppress_stan_output():
            model.fit(df)
            future = model.make_future_dataframe(periods=horizon_days)
            forecast = model.predict(future)

        tail = forecast.tail(horizon_days)
        out = []
        for _, row in tail.iterrows():
            out.append({
                "date": row["ds"].date().isoformat(),
                "predicted_quantity": max(0, round(float(row["yhat"]))),
                "lower": max(0, round(float(row["yhat_lower"]))),
                "upper": max(0, round(float(row["yhat_upper"]))),
            })
        status = "ok"
    except Exception as exc:
        logger.warning("prophet_failed item=%s error=%s — using weekday-average fallback",
                       menu_item_id, str(exc)[:150])
        out = _weekday_average_forecast(df, horizon_days)
        status = "ok_fallback"

    return {
        "menu_item_id": menu_item_id,
        "name": name,
        "status": status,
        "history_days": len(df),
        "forecast": out,
    }


def daily_prep_brief(db: Session, restaurant_id: int, horizon_days: int = 1) -> dict:
    """
    For every menu item, forecast demand for the next `horizon_days`, compare
    against current stock, and emit an actionable preparation recommendation.
    """
    menu_items = db.query(MenuItem).filter(
        MenuItem.restaurant_id == restaurant_id, MenuItem.is_available == True  # noqa: E712
    ).all()
    briefs = []
    for mi in menu_items:
        fc = forecast_item_demand(db, restaurant_id, mi.id, horizon_days=horizon_days)
        inv = db.query(Inventory).filter(
            Inventory.restaurant_id == restaurant_id, Inventory.menu_item_id == mi.id
        ).first()
        on_hand = inv.quantity_available if inv else 0
        predicted = (sum(d["predicted_quantity"] for d in fc["forecast"])
                     if fc["status"] in ("ok", "ok_fallback") else None)

        if predicted is None:
            recommendation = "not_enough_data"
            prep_qty = 0
        else:
            shortfall = predicted - on_hand
            prep_qty = max(0, shortfall)
            recommendation = "prepare_more" if shortfall > 0 else "sufficient_stock"

        briefs.append({
            "menu_item_id": mi.id,
            "name": mi.name,
            "category": mi.category,
            "predicted_demand": predicted,
            "current_stock": on_hand,
            "recommended_prep_quantity": prep_qty,
            "recommendation": recommendation,
            "forecast_status": fc["status"],
        })

    briefs.sort(key=lambda b: (b["recommended_prep_quantity"] or 0), reverse=True)
    return {
        "generated_at": datetime.utcnow().isoformat(),
        "horizon_days": horizon_days,
        "items": briefs,
    }
