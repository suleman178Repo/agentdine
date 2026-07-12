import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.db.database import engine, Base
from backend.api.routes import menu, orders, webhook, customers, analytics, promotions, auth, restaurant, admin, conversations

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

from backend.core.config import validate_production_settings

_problems = validate_production_settings()
if _problems:
    raise RuntimeError(
        "Refusing to start in production with insecure settings:\n  - " + "\n  - ".join(_problems)
    )

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AgentDine API",
    description="Autonomous Multi-Agent System for Restaurant Operations",
    version="1.0.0"
)

# Allow the Next.js owner dashboard (different origin) to call the API from the
# browser. Override allowed origins in production via DASHBOARD_ORIGINS (CSV).
_dashboard_origins = os.getenv(
    "DASHBOARD_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000",
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _dashboard_origins if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(menu.router, tags=["Menu"])
app.include_router(orders.router, tags=["Orders"])
app.include_router(webhook.router, tags=["Chat"])
app.include_router(customers.router, tags=["Customers"])
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(restaurant.router)
app.include_router(analytics.router)
app.include_router(promotions.router)
app.include_router(conversations.router)

@app.get("/")
def root():
    return {"message": "AgentDine API is running"}

@app.get("/health")
def health():
    return {"status": "ok"}
