from backend.db.database import SessionLocal, engine
from backend.db.models import MenuItem, Inventory, Restaurant, Base

DEFAULT_RESTAURANT_ID = 1


def ensure_default_restaurant(db) -> int:
    """Make sure the demo restaurant (tenant) exists and return its id."""
    restaurant = db.query(Restaurant).filter(Restaurant.id == DEFAULT_RESTAURANT_ID).first()
    if not restaurant:
        restaurant = Restaurant(
            id=DEFAULT_RESTAURANT_ID, name="Demo Restaurant", slug="demo",
            is_active=True, subscription_status="active", subscription_plan="pro",
        )
        db.add(restaurant)
        db.commit()
    return DEFAULT_RESTAURANT_ID


def seed_data():
    db = SessionLocal()

    try:
        restaurant_id = ensure_default_restaurant(db)

        # Check if already seeded
        existing = db.query(MenuItem).first()
        if existing:
            print("Database already has data. Skipping seed.")
            return

        # Menu Items for a typical Pakistani restaurant
        menu_items = [
            MenuItem(name="Zinger Burger", name_urdu="زنگر برگر", price=350, category="Burgers", is_available=True),
            MenuItem(name="Beef Burger", name_urdu="بیف برگر", price=300, category="Burgers", is_available=True),
            MenuItem(name="Chicken Shawarma", name_urdu="چکن شاورما", price=250, category="Shawarma",
                     is_available=True),
            MenuItem(name="Beef Shawarma", name_urdu="بیف شاورما", price=280, category="Shawarma", is_available=True),
            MenuItem(name="Chicken Karahi", name_urdu="چکن کڑاہی", price=850, category="Main Course",
                     is_available=True),
            MenuItem(name="Mutton Karahi", name_urdu="مٹن کڑاہی", price=1200, category="Main Course",
                     is_available=True),
            MenuItem(name="Chicken Biryani", name_urdu="چکن بریانی", price=400, category="Rice", is_available=True),
            MenuItem(name="Beef Biryani", name_urdu="بیف بریانی", price=450, category="Rice", is_available=True),
            MenuItem(name="Fries", name_urdu="فرائز", price=150, category="Sides", is_available=True),
            MenuItem(name="Coleslaw", name_urdu="کول سلا", price=100, category="Sides", is_available=True),
            MenuItem(name="Pepsi", name_urdu="پیپسی", price=80, category="Drinks", is_available=True),
            MenuItem(name="7Up", name_urdu="سیون اپ", price=80, category="Drinks", is_available=True),
            MenuItem(name="Lassi", name_urdu="لسی", price=120, category="Drinks", is_available=True),
        ]

        # Freshly cooked items are perishable (eligible for end-of-day
        # clearance discounts); shelf-stable drinks are not.
        for item in menu_items:
            item.is_perishable = item.category != "Drinks"
            item.restaurant_id = restaurant_id

        db.add_all(menu_items)
        db.flush()

        # Add inventory for each item
        inventory_items = [
            Inventory(menu_item_id=menu_items[0].id, quantity_available=50, low_stock_threshold=10),
            Inventory(menu_item_id=menu_items[1].id, quantity_available=40, low_stock_threshold=10),
            Inventory(menu_item_id=menu_items[2].id, quantity_available=60, low_stock_threshold=15),
            Inventory(menu_item_id=menu_items[3].id, quantity_available=45, low_stock_threshold=10),
            Inventory(menu_item_id=menu_items[4].id, quantity_available=20, low_stock_threshold=5),
            Inventory(menu_item_id=menu_items[5].id, quantity_available=15, low_stock_threshold=3),
            Inventory(menu_item_id=menu_items[6].id, quantity_available=30, low_stock_threshold=8),
            Inventory(menu_item_id=menu_items[7].id, quantity_available=25, low_stock_threshold=8),
            Inventory(menu_item_id=menu_items[8].id, quantity_available=100, low_stock_threshold=20),
            Inventory(menu_item_id=menu_items[9].id, quantity_available=80, low_stock_threshold=15),
            Inventory(menu_item_id=menu_items[10].id, quantity_available=200, low_stock_threshold=30),
            Inventory(menu_item_id=menu_items[11].id, quantity_available=200, low_stock_threshold=30),
            Inventory(menu_item_id=menu_items[12].id, quantity_available=50, low_stock_threshold=10),
        ]

        for inv in inventory_items:
            inv.restaurant_id = restaurant_id

        db.add_all(inventory_items)
        db.commit()
        print("✅ Database seeded successfully!")
        print(f"   Added {len(menu_items)} menu items with inventory")

    except Exception as e:
        db.rollback()
        print(f"❌ Seeding failed: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()