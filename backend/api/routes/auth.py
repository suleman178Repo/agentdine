"""Authentication: self-serve signup, login, and current-account lookup."""
import re
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from backend.db.database import get_db
from backend.db.models import Restaurant, User
from backend.core.security import hash_password, verify_password, create_access_token
from backend.core.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Auth"])
logger = logging.getLogger(__name__)


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    restaurant_name: str = Field(min_length=2, max_length=150)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    restaurant_id: int | None  # None for platform_admin accounts
    restaurant_name: str
    email: str
    role: str = "owner"


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "restaurant"


def _unique_slug(db: Session, name: str) -> str:
    base = _slugify(name)
    slug = base
    i = 1
    while db.query(Restaurant).filter(Restaurant.slug == slug).first():
        i += 1
        slug = f"{base}-{i}"
    return slug


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(data: SignupRequest, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    restaurant = Restaurant(
        name=data.restaurant_name.strip(),
        slug=_unique_slug(db, data.restaurant_name),
        is_active=True,
        subscription_status="trial",
    )
    db.add(restaurant)
    db.flush()

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        restaurant_id=restaurant.id,
        role="owner",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    db.refresh(restaurant)

    token = create_access_token(user_id=user.id, restaurant_id=restaurant.id, email=user.email)
    logger.info("signup restaurant_id=%s email=%s", restaurant.id, email)
    return TokenResponse(
        access_token=token, restaurant_id=restaurant.id,
        restaurant_name=restaurant.name, email=user.email, role=user.role,
    )


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    email = data.email.lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    restaurant = db.query(Restaurant).filter(Restaurant.id == user.restaurant_id).first() if user.restaurant_id else None
    token = create_access_token(user_id=user.id, restaurant_id=user.restaurant_id, email=user.email)
    return TokenResponse(
        access_token=token, restaurant_id=user.restaurant_id,
        restaurant_name=restaurant.name if restaurant else "", email=user.email, role=user.role,
    )


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    restaurant = db.query(Restaurant).filter(Restaurant.id == user.restaurant_id).first()
    return {
        "user": {"id": user.id, "email": user.email, "role": user.role},
        "restaurant": {
            "id": restaurant.id,
            "name": restaurant.name,
            "slug": restaurant.slug,
            "currency": restaurant.currency,
            "timezone": restaurant.timezone,
            "phone_number_id": restaurant.phone_number_id,
            "subscription_status": restaurant.subscription_status,
        } if restaurant else None,
    }
