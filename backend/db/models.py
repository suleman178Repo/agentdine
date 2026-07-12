from sqlalchemy import (
    Column, Integer, String, Boolean, Numeric, Text, TIMESTAMP, ForeignKey, UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.db.database import Base


class Restaurant(Base):
    """A tenant. Every menu/order/customer row belongs to exactly one restaurant."""
    __tablename__ = "restaurants"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    slug = Column(String(80), unique=True, nullable=False)
    # WhatsApp: the business phone number id that Meta sends in webhook metadata.
    phone_number_id = Column(String(50), unique=True, nullable=True)
    whatsapp_token = Column(Text, nullable=True)  # per-restaurant send token (falls back to platform)
    notification_phone = Column(String(20), nullable=True)  # owner's number for new-order WhatsApp alerts
    cuisine = Column(String(80), nullable=True)  # e.g. "Pakistani BBQ", "Italian pizza" — personalizes the waiter
    bot_tested_at = Column(TIMESTAMP, nullable=True)  # onboarding: owner tried the sandbox chat
    # Managed onboarding fallback: the WhatsApp number the owner asked us to set
    # up for them (white-glove) until Embedded Signup connects it properly.
    whatsapp_setup_request = Column(String(30), nullable=True)
    timezone = Column(String(50), default="Asia/Karachi")
    currency = Column(String(10), default="PKR")
    is_active = Column(Boolean, default=True, nullable=False)
    subscription_status = Column(String(20), default="trial")  # trial | active | suspended
    subscription_plan = Column(String(30), nullable=True)
    # Loyalty program config: reward after N successful deliveries.
    loyalty_threshold = Column(Integer, default=5, nullable=False)
    loyalty_discount_pct = Column(Integer, default=10, nullable=False)
    # End-of-day clearance discounts: owner can switch off or cap the depth.
    eod_discounts_enabled = Column(Boolean, default=True, nullable=False)
    eod_max_discount_pct = Column(Integer, default=30, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())

    users = relationship("User", back_populates="restaurant")


class User(Base):
    """A dashboard account. One owner per restaurant now; supports staff later."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    # NULL for platform_admin accounts (founders) — they belong to no restaurant.
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=True)
    role = Column(String(20), default="owner")  # owner | staff | platform_admin
    created_at = Column(TIMESTAMP, server_default=func.now())

    restaurant = relationship("Restaurant", back_populates="users")


class Customer(Base):
    __tablename__ = "customers"
    # A customer is unique per restaurant, not globally — the same phone can be a
    # customer of multiple restaurants, each with its own relationship + address.
    __table_args__ = (UniqueConstraint("restaurant_id", "phone", name="uq_customer_restaurant_phone"),)

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    phone = Column(String(20), nullable=False)
    name = Column(String(100), nullable=True)
    address = Column(Text, nullable=True)  # last used delivery address, remembered across orders
    total_orders = Column(Integer, default=0)
    total_spent = Column(Numeric(10, 2), default=0)
    first_order_at = Column(TIMESTAMP, nullable=True)
    last_order_at = Column(TIMESTAMP, nullable=True)
    tag = Column(String(20), default="new")
    # Delivery reliability + loyalty tracking.
    successful_orders = Column(Integer, default=0, nullable=False)   # delivered orders
    failed_deliveries = Column(Integer, default=0, nullable=False)   # customer-fault only
    is_blacklisted = Column(Boolean, default=False, nullable=False)
    loyalty_reward_pct = Column(Integer, nullable=True)  # pending one-time discount on next order
    created_at = Column(TIMESTAMP, server_default=func.now())

    orders = relationship("Order", back_populates="customer")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    name_urdu = Column(String(100), nullable=True)
    price = Column(Numeric(10, 2), nullable=False)
    category = Column(String(50), nullable=False)
    is_available = Column(Boolean, default=True)
    # Perishable (freshly cooked) items are eligible for end-of-day clearance
    # discounts; shelf-stable drinks are not.
    is_perishable = Column(Boolean, default=False, nullable=False)

    inventory = relationship("Inventory", back_populates="menu_item", uselist=False)
    order_items = relationship("OrderItem", back_populates="menu_item")


class Inventory(Base):
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    quantity_available = Column(Integer, nullable=False, default=0)
    low_stock_threshold = Column(Integer, default=5)
    last_updated = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    menu_item = relationship("MenuItem", back_populates="inventory")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    customer_phone = Column(String(20), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    status = Column(String(20), default="pending")
    total_amount = Column(Numeric(10, 2), default=0)
    order_source = Column(String(20), default="whatsapp")
    delivery_address = Column(Text, nullable=True)  # address captured for this order
    # Delivery lifecycle: confirmed -> preparing -> out_for_delivery -> delivered/failed
    failure_reason = Column(String(30), nullable=True)  # set when status = failed
    delivered_at = Column(TIMESTAMP, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

    customer = relationship("Customer", back_populates="orders")
    order_items = relationship("OrderItem", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    customization = Column(Text, nullable=True)
    price = Column(Numeric(10, 2), nullable=False)

    order = relationship("Order", back_populates="order_items")
    menu_item = relationship("MenuItem", back_populates="order_items")


class ChatLog(Base):
    """Every WhatsApp exchange the waiter has, persisted so the owner can read
    their customers' conversations from the dashboard (Redis history is only a
    30-minute working memory for the LLM)."""
    __tablename__ = "chat_logs"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    customer_phone = Column(String(20), nullable=False, index=True)
    direction = Column(String(3), nullable=False)  # "in" (customer) | "out" (AI waiter)
    content = Column(Text, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now(), index=True)


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    restaurant_id = Column(Integer, ForeignKey("restaurants.id"), nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    customer_phone = Column(String(20), nullable=False)
    rating = Column(Integer, nullable=True)  # 1-5, derived from digits or sentiment
    sentiment = Column(String(20), nullable=True)  # positive | neutral | negative
    comment = Column(Text, nullable=True)  # raw customer message
    created_at = Column(TIMESTAMP, server_default=func.now())

    order = relationship("Order")
    customer = relationship("Customer")