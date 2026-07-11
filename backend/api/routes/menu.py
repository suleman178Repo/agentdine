"""Menu & inventory — listing plus owner management (create/update/stock/delete)."""
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.core.deps import get_current_restaurant_id
from backend.db.models import MenuItem, Inventory, OrderItem

router = APIRouter()


class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    category: str = Field(min_length=1, max_length=50)
    name_urdu: str | None = Field(default=None, max_length=100)
    is_perishable: bool = False
    initial_stock: int = Field(default=0, ge=0)
    low_stock_threshold: int = Field(default=5, ge=0)


class MenuItemUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=100)
    name_urdu: str | None = Field(default=None, max_length=100)
    price: float | None = Field(default=None, gt=0)
    category: str | None = Field(default=None, max_length=50)
    is_available: bool | None = None
    is_perishable: bool | None = None


class StockUpdate(BaseModel):
    quantity_available: int | None = Field(default=None, ge=0)  # absolute set
    delta: int | None = None                                    # or relative change
    low_stock_threshold: int | None = Field(default=None, ge=0)


class MenuImportRequest(BaseModel):
    text: str = Field(min_length=10, max_length=20000)
    dry_run: bool = True  # preview by default; set false to create the items


class MenuImportConfirm(BaseModel):
    items: list[MenuItemCreate]  # (possibly edited) preview rows to create in bulk


def _serialize(item: MenuItem, inventory: Inventory | None) -> dict:
    stock = inventory.quantity_available if inventory else 0
    return {
        "id": item.id,
        "name": item.name,
        "name_urdu": item.name_urdu,
        "price": float(item.price),
        "category": item.category,
        "is_available": item.is_available,
        "is_perishable": item.is_perishable,
        "stock": stock,
        "low_stock_threshold": inventory.low_stock_threshold if inventory else None,
        "low_stock": stock <= inventory.low_stock_threshold if inventory else True,
    }


def _get_owned_item(db: Session, restaurant_id: int, item_id: int) -> MenuItem:
    item = db.query(MenuItem).filter(
        MenuItem.id == item_id, MenuItem.restaurant_id == restaurant_id
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    return item


def _inventory_for(db: Session, restaurant_id: int, item_id: int) -> Inventory | None:
    return db.query(Inventory).filter(
        Inventory.restaurant_id == restaurant_id, Inventory.menu_item_id == item_id
    ).first()


@router.get("/menu")
def get_menu(
    include_unavailable: bool = Query(False, description="Include archived/unavailable items (for management)"),
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    q = db.query(MenuItem).filter(MenuItem.restaurant_id == restaurant_id)
    if not include_unavailable:
        q = q.filter(MenuItem.is_available == True)  # noqa: E712
    items = q.order_by(MenuItem.category, MenuItem.name).all()

    menu = [_serialize(item, _inventory_for(db, restaurant_id, item.id)) for item in items]
    return {"menu": menu, "total_items": len(menu)}


@router.post("/menu", status_code=201)
def create_menu_item(
    data: MenuItemCreate,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    item = MenuItem(
        restaurant_id=restaurant_id,
        name=data.name.strip(),
        name_urdu=data.name_urdu,
        price=data.price,
        category=data.category.strip(),
        is_available=True,
        is_perishable=data.is_perishable,
    )
    db.add(item)
    db.flush()
    inventory = Inventory(
        restaurant_id=restaurant_id,
        menu_item_id=item.id,
        quantity_available=data.initial_stock,
        low_stock_threshold=data.low_stock_threshold,
    )
    db.add(inventory)
    db.commit()
    db.refresh(item)
    db.refresh(inventory)
    return _serialize(item, inventory)


@router.post("/menu/import")
def import_menu(
    data: MenuImportRequest,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """
    AI menu import: paste raw menu text -> structured items. Default is a
    preview (dry_run=true) so the owner can fix prices/names before creating.
    With dry_run=false, priced items are created immediately (unpriced ones are
    skipped and reported back).
    """
    from backend.agents.menu_import import extract_menu_items

    try:
        extracted = extract_menu_items(data.text)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Menu extraction failed: {exc}")

    if data.dry_run:
        return {"status": "preview", "items": extracted, "count": len(extracted)}

    created, skipped = [], []
    for it in extracted:
        if it["price"] is None:
            skipped.append({**it, "reason": "no price detected"})
            continue
        item = MenuItem(
            restaurant_id=restaurant_id, name=it["name"], name_urdu=it["name_urdu"],
            price=it["price"], category=it["category"], is_available=True,
            is_perishable=it["is_perishable"],
        )
        db.add(item)
        db.flush()
        db.add(Inventory(restaurant_id=restaurant_id, menu_item_id=item.id,
                         quantity_available=0, low_stock_threshold=5))
        created.append(_serialize(item, None))
    db.commit()
    return {"status": "imported", "created": created, "skipped": skipped,
            "created_count": len(created), "skipped_count": len(skipped)}


@router.post("/menu/import/confirm", status_code=201)
def confirm_menu_import(
    data: MenuImportConfirm,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    """Bulk-create the (owner-edited) preview rows. Same shape as POST /menu, many at once."""
    created = []
    for row in data.items:
        item = MenuItem(
            restaurant_id=restaurant_id, name=row.name.strip(), name_urdu=row.name_urdu,
            price=row.price, category=row.category.strip(), is_available=True,
            is_perishable=row.is_perishable,
        )
        db.add(item)
        db.flush()
        inv = Inventory(restaurant_id=restaurant_id, menu_item_id=item.id,
                        quantity_available=row.initial_stock, low_stock_threshold=row.low_stock_threshold)
        db.add(inv)
        created.append(_serialize(item, inv))
    db.commit()
    return {"status": "imported", "created": created, "created_count": len(created)}


@router.patch("/menu/{item_id}")
def update_menu_item(
    item_id: int,
    data: MenuItemUpdate,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    item = _get_owned_item(db, restaurant_id, item_id)
    for field in ("name", "name_urdu", "price", "category", "is_available", "is_perishable"):
        value = getattr(data, field)
        if value is not None:
            setattr(item, field, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(item)
    return _serialize(item, _inventory_for(db, restaurant_id, item_id))


@router.patch("/menu/{item_id}/stock")
def update_stock(
    item_id: int,
    data: StockUpdate,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    _get_owned_item(db, restaurant_id, item_id)
    inventory = _inventory_for(db, restaurant_id, item_id)
    if not inventory:
        inventory = Inventory(restaurant_id=restaurant_id, menu_item_id=item_id, quantity_available=0)
        db.add(inventory)
        db.flush()

    if data.quantity_available is not None:
        inventory.quantity_available = data.quantity_available
    elif data.delta is not None:
        inventory.quantity_available = max(0, inventory.quantity_available + data.delta)
    if data.low_stock_threshold is not None:
        inventory.low_stock_threshold = data.low_stock_threshold

    db.commit()
    db.refresh(inventory)
    item = _get_owned_item(db, restaurant_id, item_id)
    return _serialize(item, inventory)


@router.delete("/menu/{item_id}")
def delete_menu_item(
    item_id: int,
    restaurant_id: int = Depends(get_current_restaurant_id),
    db: Session = Depends(get_db),
):
    item = _get_owned_item(db, restaurant_id, item_id)
    # Items with order history can't be hard-deleted (referential integrity);
    # archive them instead so historical orders stay intact.
    has_orders = db.query(OrderItem).filter(OrderItem.menu_item_id == item_id).first() is not None
    if has_orders:
        item.is_available = False
        db.commit()
        return {"status": "archived", "reason": "item has order history; marked unavailable"}

    inventory = _inventory_for(db, restaurant_id, item_id)
    if inventory:
        db.delete(inventory)
    db.delete(item)
    db.commit()
    return {"status": "deleted"}
