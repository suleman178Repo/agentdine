from fastapi import FastAPI
from backend.db.database import engine, Base

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AgentDine API",
    description="Autonomous Multi-Agent System for Restaurant Operations",
    version="1.0.0"
)

@app.get("/")
def root():
    return {"message": "AgentDine API is running"}

@app.get("/health")
def health():
    return {"status": "ok"}