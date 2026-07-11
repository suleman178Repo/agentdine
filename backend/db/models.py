from sqlalchemy import Column, Integer, String, Boolean, Numeric, Text, TIMESTAMP, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from backend.db.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=True)
    address = Column(Text, nullable=True)  # last used delivery address, remembered across orders
    total_orders = Column(Integer, default=0)
    total_spent = Column(Numeric(10, 2), default=0)
    first_order_at = Column(TIMESTAMP, nullable=True)
    last_order_at = Column(TIMESTAMP, nullable=True)
    tag = Column(String(20), default="new")
    created_at = Column(TIMESTAMP, server_default=func.now())

    orders = relationship("Order", back_populates="customer")


class MenuItem(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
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
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    quantity_available = Column(Integer, nullable=False, default=0)
    low_stock_threshold = Column(Integer, default=5)
    last_updated = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    menu_item = relationship("MenuItem", back_populates="inventory")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    customer_phone = Column(String(20), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    status = Column(String(20), default="pending")
    total_amount = Column(Numeric(10, 2), default=0)
    order_source = Column(String(20), default="whatsapp")
    delivery_address = Column(Text, nullable=True)  # address captured for this order
    created_at = Column(TIMESTAMP, server_default=func.now())

    customer = relationship("Customer", back_populates="orders")
    order_items = relationship("OrderItem", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    menu_item_id = Column(Integer, ForeignKey("menu_items.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    customization = Column(Text, nullable=True)
    price = Column(Numeric(10, 2), nullable=False)

    order = relationship("Order", back_populates="order_items")
    menu_item = relationship("MenuItem", back_populates="order_items")


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    customer_phone = Column(String(20), nullable=False)
    rating = Column(Integer, nullable=True)  # 1-5, derived from digits or sentiment
    sentiment = Column(String(20), nullable=True)  # positive | neutral | negative
    comment = Column(Text, nullable=True)  # raw customer message
    created_at = Column(TIMESTAMP, server_default=func.now())

    order = relationship("Order")
    customer = relationship("Customer")