"""Authentication: self-serve signup, login, and current-account lookup."""
import re
import logging

import redis
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from backend.core.config import settings
from backend.db.database import get_db
from backend.db.models import Restaurant, User
from backend.core.security import hash_password, verify_password, create_access_token
from backend.core.deps import get_current_user

router = APIRouter(prefix="/auth", tags=["Auth"])
logger = logging.getLogger(__name__)

_redis = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)


def _client_ip(request: Request) -> str:
    """Real client IP. Behind Caddy/proxies the socket is the proxy, so trust
    the first X-Forwarded-For hop when present."""
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _rate_limit(key: str, max_attempts: int, window_seconds: int) -> None:
    """
    Redis sliding counter; raises 429 past the limit. Fails OPEN if Redis is
    down (an outage should not lock every owner out of their dashboard).
    """
    full_key = f"agentdine:ratelimit:{key}"
    try:
        count = _redis.incr(full_key)
        if count == 1:
            _redis.expire(full_key, window_seconds)
        if count > max_attempts:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many attempts. Please try again later.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("rate_limit_unavailable key=%s error=%s", key, str(exc))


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
def signup(data: SignupRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _client_ip(request)
    _rate_limit(f"signup:{client_ip}", max_attempts=10, window_seconds=3600)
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
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    client_ip = _client_ip(request)
    email = data.email.lower()
    # Two scopes: per-account (stops a targeted brute force) and per-IP
    # (stops one machine spraying many accounts).
    _rate_limit(f"login:email:{email}", max_attempts=10, window_seconds=900)
    _rate_limit(f"login:ip:{client_ip}", max_attempts=30, window_seconds=900)
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    restaurant = db.query(Restaurant).filter(Restaurant.id == user.restaurant_id).first() if user.restaurant_id else None
    token = create_access_token(user_id=user.id, restaurant_id=user.restaurant_id, email=user.email)
    return TokenResponse(
        access_token=token, restaurant_id=user.restaurant_id,
        restaurant_name=restaurant.name if restaurant else "", email=user.email, role=user.role,
    )


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6, max_length=128)


@router.post("/change-password")
def change_password(
    data: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    logger.info("password_changed user_id=%s", user.id)
    return {"status": "password_changed"}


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
