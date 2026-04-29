from fastapi import FastAPI
from backend.db.database import engine, Base
from backend.api.routes import menu, orders, webhook

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AgentDine API",
    description="Autonomous Multi-Agent System for Restaurant Operations",
    version="1.0.0"
)

app.include_router(menu.router, tags=["Menu"])
app.include_router(orders.router, tags=["Orders"])
app.include_router(webhook.router, tags=["Chat"])

@app.get("/")
def root():
    return {"message": "AgentDine API is running"}

@app.get("/health")
def health():
    return {"status": "ok"}