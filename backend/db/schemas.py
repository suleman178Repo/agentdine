from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# Menu Schemas
class MenuItemResponse(BaseModel):
    id: int
    name: str
    name_urdu: Optional[str]
    price: float
    category: str
    is_available: bool
    stock: int
    low_stock: bool

    class Config:
        from_attributes = True


class MenuResponse(BaseModel):
    menu: List[MenuItemResponse]
    total_items: int


# Order Schemas
class OrderItemCreate(BaseModel):
    menu_item_id: int
    quantity: int = Field(ge=1, le=50)  # sane bounds; negative qty must never inflate stock
    customization: Optional[str] = None


class OrderCreate(BaseModel):
    customer_phone: str = Field(min_length=7, max_length=20)
    order_source: Optional[str] = "dashboard"
    items: List[OrderItemCreate] = Field(min_length=1)


class OrderItemResponse(BaseModel):
    id: int
    menu_item_id: int
    quantity: int
    customization: Optional[str]
    price: float

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    id: int
    customer_phone: str
    status: str
    total_amount: float
    order_source: str
    created_at: datetime
    items: List[OrderItemResponse]

    class Config:
        from_attributes = True


class CustomerSummaryResponse(BaseModel):
    id: int
    phone: str
    name: Optional[str]
    total_orders: int
    total_spent: float
    first_order_at: Optional[datetime]
    last_order_at: Optional[datetime]
    tag: str
    created_at: datetime

    class Config:
        from_attributes = True


class CustomerDetailResponse(CustomerSummaryResponse):
    recent_orders: List[dict]