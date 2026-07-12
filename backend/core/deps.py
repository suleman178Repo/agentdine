"""FastAPI dependencies for authentication and tenant resolution."""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from backend.core.security import decode_access_token
from backend.db.database import get_db
from backend.db.models import User, Restaurant

bearer_scheme = HTTPBearer(auto_error=True)

_CREDENTIALS_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_access_token(credentials.credentials)
    if not payload or "sub" not in payload:
        raise _CREDENTIALS_ERROR
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user:
        raise _CREDENTIALS_ERROR
    return user


def get_current_restaurant(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Restaurant:
    restaurant = db.query(Restaurant).filter(Restaurant.id == user.restaurant_id).first()
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Restaurant inactive or not found")
    return restaurant


def get_current_restaurant_id(restaurant: Restaurant = Depends(get_current_restaurant)) -> int:
    """Convenience dependency for routes that only need the tenant id for scoping."""
    return restaurant.id


def get_platform_admin(user: User = Depends(get_current_user)) -> User:
    """Founders only: gate for the /admin platform panel."""
    if user.role != "platform_admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Platform admin access required")
    return user
