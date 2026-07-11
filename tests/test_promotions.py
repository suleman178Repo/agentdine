from datetime import datetime, timedelta

import pytest

from backend.db.database import SessionLocal, Base, engine
from backend.db.models import MenuItem, Inventory, Order, OrderItem
from backend.agents import manager_agent
from tests.factories import ensure_restaurant, RID


@pytest.fixture
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    ensure_restaurant(session)
    yield session
    session.close()


def _order_with(db, menu_item, qty, days_ago):
    order = Order(
        restaurant_id=RID,
        customer_phone="+920000000000",
        status="confirmed",
        total_amount=float(menu_item.price) * qty,
        order_source="seed",
        created_at=datetime.utcnow() - timedelta(days=days_ago),
    )
    db.add(order)
    db.flush()
    db.add(OrderItem(restaurant_id=RID, order_id=order.id, menu_item_id=menu_item.id, quantity=qty, price=menu_item.price))
    return order


def test_eod_discount_targets_overstocked_perishable_only(db):
    # Perishable item, overstocked relative to sales -> should be discounted.
    biryani = MenuItem(restaurant_id=RID, name="Chicken Biryani", price=400, category="Rice", is_available=True, is_perishable=True)
    # Shelf-stable drink -> never discounted, even if overstocked.
    pepsi = MenuItem(restaurant_id=RID, name="Pepsi", price=80, category="Drinks", is_available=True, is_perishable=False)
    db.add_all([biryani, pepsi])
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=biryani.id, quantity_available=40))  # ~13 days cover
    db.add(Inventory(restaurant_id=RID, menu_item_id=pepsi.id, quantity_available=200))
    db.commit()

    # ~3/day sales over 30 days for both.
    for d in range(30):
        _order_with(db, biryani, 3, d)
        _order_with(db, pepsi, 3, d)
    db.commit()

    plan = manager_agent.eod_discount_plan(db, RID, days=30)
    names = {d["name"]: d for d in plan["discounts"]}

    assert "Chicken Biryani" in names
    assert names["Chicken Biryani"]["discount_pct"] == 30  # heavy overstock
    assert names["Chicken Biryani"]["discounted_price"] == 280.0
    assert "Pepsi" not in names  # drinks excluded
    assert plan["broadcast_message"] is not None


def test_eod_discount_skips_items_that_will_sell_out(db):
    # Perishable but stock < 1 day of demand -> no discount.
    karahi = MenuItem(restaurant_id=RID, name="Chicken Karahi", price=850, category="Main Course", is_available=True, is_perishable=True)
    db.add(karahi)
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=karahi.id, quantity_available=2))
    db.commit()
    for d in range(30):
        _order_with(db, karahi, 5, d)  # 5/day, only 2 in stock
    db.commit()

    plan = manager_agent.eod_discount_plan(db, RID, days=30)
    assert all(d["name"] != "Chicken Karahi" for d in plan["discounts"])


def test_frequently_bought_together(db):
    burger = MenuItem(restaurant_id=RID, name="Zinger Burger", price=350, category="Burgers", is_available=True, is_perishable=True)
    pepsi = MenuItem(restaurant_id=RID, name="Pepsi", price=80, category="Drinks", is_available=True, is_perishable=False)
    db.add_all([burger, pepsi])
    db.flush()
    db.add(Inventory(restaurant_id=RID, menu_item_id=burger.id, quantity_available=10))
    db.add(Inventory(restaurant_id=RID, menu_item_id=pepsi.id, quantity_available=50))
    db.commit()

    # Three orders that each contain both items.
    for d in range(3):
        order = Order(restaurant_id=RID, customer_phone="+920000000001", status="confirmed", total_amount=430, order_source="seed")
        db.add(order)
        db.flush()
        db.add(OrderItem(restaurant_id=RID, order_id=order.id, menu_item_id=burger.id, quantity=1, price=350))
        db.add(OrderItem(restaurant_id=RID, order_id=order.id, menu_item_id=pepsi.id, quantity=1, price=80))
    db.commit()

    pairs = manager_agent.frequently_bought_together(db, RID, burger.id, limit=3)
    assert pairs and pairs[0]["name"] == "Pepsi"
    assert pairs[0]["times_bought_together"] == 3
