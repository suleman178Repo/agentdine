"""
Synthetic historical order generator (DEVELOPMENT / DEMO ONLY).

The proposal anticipates using "a synthetic dataset of simulated restaurant
transactions for early development" before real pilot data is available. Prophet
demand forecasting needs a dense daily time-series (60+ days), which the handful
of real test orders cannot provide.

This script fabricates ~90 days of realistic order history with:
  - weekly seasonality (Thu/Fri/Sat busier, typical for Pakistani eateries),
  - a mild upward sales trend,
  - per-item popularity weights,
  - intra-day peak hours (lunch 12-15, dinner 19-22).

All generated rows are tagged order_source="seed" so they are easy to tell apart
from real "whatsapp" orders and can be wiped/regenerated idempotently.

Usage:
    python -m backend.seed_history            # generate if not already present
    python -m backend.seed_history --reset    # wipe synthetic orders, regenerate
    python -m backend.seed_history --days 120  # custom history length
"""
import argparse
import random
from datetime import datetime, timedelta

from sqlalchemy import func

from backend.db.database import SessionLocal
from backend.db.models import MenuItem, Inventory, Order, OrderItem, Customer

SEED_SOURCE = "seed"

# Relative popularity weight per category (higher = ordered more often).
CATEGORY_WEIGHT = {
    "Burgers": 5.0,
    "Shawarma": 4.0,
    "Rice": 3.5,
    "Main Course": 1.5,
    "Sides": 3.0,
    "Drinks": 4.5,
}

# Synthetic customer phone pool (repeat customers so customer analytics work).
CUSTOMER_POOL = [f"+92300{n:07d}" for n in range(1, 41)]

# Intra-day ordering weights by hour (peaks at lunch & dinner).
HOUR_WEIGHTS = {
    11: 2, 12: 6, 13: 7, 14: 5, 15: 3, 16: 2, 17: 2,
    18: 3, 19: 7, 20: 9, 21: 8, 22: 5, 23: 2,
}


def _daily_order_count(day: datetime, day_index: int, total_days: int) -> int:
    """Base volume + weekday seasonality + trend + noise."""
    base = 8
    # Monday=0 .. Sunday=6. Thu(3)/Fri(4)/Sat(5) are the busy nights.
    weekday_bonus = {0: 0, 1: 0, 2: 1, 3: 4, 4: 6, 5: 5, 6: 2}[day.weekday()]
    trend = (day_index / total_days) * 6  # gentle growth over the window
    noise = random.gauss(0, 1.5)
    return max(2, round(base + weekday_bonus + trend + noise))


def _weighted_choice(items, weights):
    return random.choices(items, weights=weights, k=1)[0]


def _random_time_on(day: datetime) -> datetime:
    hours = list(HOUR_WEIGHTS.keys())
    weights = list(HOUR_WEIGHTS.values())
    hour = random.choices(hours, weights=weights, k=1)[0]
    return day.replace(
        hour=hour, minute=random.randint(0, 59), second=random.randint(0, 59), microsecond=0
    )


def generate(days: int = 90, reset: bool = False) -> None:
    db = SessionLocal()
    try:
        existing = db.query(Order).filter(Order.order_source == SEED_SOURCE).count()
        if existing and not reset:
            print(f"Already have {existing} synthetic orders. Use --reset to regenerate.")
            return

        if reset and existing:
            seed_order_ids = [
                oid for (oid,) in db.query(Order.id).filter(Order.order_source == SEED_SOURCE).all()
            ]
            db.query(OrderItem).filter(OrderItem.order_id.in_(seed_order_ids)).delete(
                synchronize_session=False
            )
            db.query(Order).filter(Order.order_source == SEED_SOURCE).delete(
                synchronize_session=False
            )
            db.commit()
            print(f"Wiped {len(seed_order_ids)} old synthetic orders.")

        restaurant_id = 1  # synthetic data belongs to the demo restaurant
        menu = db.query(MenuItem).filter(MenuItem.restaurant_id == restaurant_id).all()
        if not menu:
            print("No menu items. Run `python -m backend.seed` first.")
            return

        item_weights = [CATEGORY_WEIGHT.get(m.category, 1.0) for m in menu]

        # Ensure synthetic customers exist.
        phone_to_customer = {}
        now = datetime.utcnow()
        for phone in CUSTOMER_POOL:
            cust = db.query(Customer).filter(
                Customer.restaurant_id == restaurant_id, Customer.phone == phone
            ).first()
            if not cust:
                cust = Customer(restaurant_id=restaurant_id, phone=phone, total_orders=0, total_spent=0, tag="new")
                db.add(cust)
                db.flush()
            phone_to_customer[phone] = cust

        start_day = (now - timedelta(days=days)).replace(hour=0, minute=0, second=0, microsecond=0)
        orders_made = 0
        items_made = 0

        for day_index in range(days):
            day = start_day + timedelta(days=day_index)
            count = _daily_order_count(day, day_index, days)
            for _ in range(count):
                phone = random.choice(CUSTOMER_POOL)
                customer = phone_to_customer[phone]
                created = _random_time_on(day)

                num_lines = random.choices([1, 2, 3, 4], weights=[3, 5, 3, 1], k=1)[0]
                chosen = set()
                order_total = 0.0
                line_rows = []
                for _ in range(num_lines):
                    menu_item = _weighted_choice(menu, item_weights)
                    if menu_item.id in chosen:
                        continue
                    chosen.add(menu_item.id)
                    qty = random.choices([1, 2, 3], weights=[6, 3, 1], k=1)[0]
                    price = float(menu_item.price)
                    order_total += price * qty
                    line_rows.append((menu_item.id, qty, price))

                if not line_rows:
                    continue

                order = Order(
                    restaurant_id=restaurant_id,
                    customer_phone=phone,
                    customer_id=customer.id,
                    status="confirmed",
                    total_amount=round(order_total, 2),
                    order_source=SEED_SOURCE,
                    created_at=created,
                )
                db.add(order)
                db.flush()
                for menu_item_id, qty, price in line_rows:
                    db.add(OrderItem(
                        restaurant_id=restaurant_id,
                        order_id=order.id,
                        menu_item_id=menu_item_id,
                        quantity=qty,
                        customization="none",
                        price=price,
                    ))
                    items_made += 1

                customer.total_orders = (customer.total_orders or 0) + 1
                customer.total_spent = round(float(customer.total_spent or 0) + order_total, 2)
                customer.first_order_at = customer.first_order_at or created
                customer.last_order_at = created
                orders_made += 1

            if day_index % 15 == 0:
                db.flush()

        db.commit()
        print(f"Generated {orders_made} synthetic orders ({items_made} line items) over {days} days.")
        span = db.query(func.min(Order.created_at), func.max(Order.created_at)).filter(
            Order.order_source == SEED_SOURCE
        ).first()
        print(f"   Range: {span[0]} -> {span[1]}")

        set_demo_inventory(db, days)
    except Exception as exc:
        db.rollback()
        print(f"Seeding history failed: {exc}")
        raise
    finally:
        db.close()


# Target "days of cover" cycled across items so end-of-day discount tiers vary
# in the demo (roughly: <1 day = no discount, 1-2 = 10%, 2-3 = 20%, >3 = 30%).
_COVER_TARGETS = [0.6, 1.5, 2.5, 4.0]


def set_demo_inventory(db, days: int = 90) -> None:
    """
    Reset each item's stock to a realistic multiple of its own daily sales rate,
    so forecasting, prep briefs, low-stock alerts, and end-of-day discounts all
    behave believably instead of every item reading as wildly overstocked.
    """
    items = db.query(MenuItem).order_by(MenuItem.id).all()
    updated = 0
    for idx, mi in enumerate(items):
        total = db.query(func.coalesce(func.sum(OrderItem.quantity), 0)).join(
            Order, OrderItem.order_id == Order.id
        ).filter(OrderItem.menu_item_id == mi.id).scalar()
        daily = float(total or 0) / days
        inv = db.query(Inventory).filter(Inventory.menu_item_id == mi.id).first()
        if not inv:
            continue
        if not mi.is_perishable:
            # Drinks keep comfortable shelf-stable stock.
            inv.quantity_available = max(40, int(round(daily * 8)))
        else:
            target_cover = _COVER_TARGETS[idx % len(_COVER_TARGETS)]
            inv.quantity_available = max(3, int(round(daily * target_cover)))
        updated += 1
    db.commit()
    print(f"   Set demo inventory on {updated} items (varied days-of-cover).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate synthetic order history for forecasting.")
    parser.add_argument("--days", type=int, default=90, help="Days of history to generate.")
    parser.add_argument("--reset", action="store_true", help="Wipe existing synthetic orders first.")
    args = parser.parse_args()
    random.seed(42)  # reproducible demo data
    generate(days=args.days, reset=args.reset)
