from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str
    REDIS_URL: str
    GROQ_API_KEY: str
    WHATSAPP_TOKEN: str
    WHATSAPP_PHONE_NUMBER_ID: str
    WHATSAPP_VERIFY_TOKEN: str
    WHATSAPP_APP_SECRET: str | None = None
    APP_ENV: str = "development"
    APP_PORT: int = 8000

    # Auth (JWT). Override JWT_SECRET_KEY in production via env.
    JWT_SECRET_KEY: str = "dev-insecure-change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Meta Embedded Signup (one-click WhatsApp onboarding). Set after the
    # platform Meta App is created + approved; endpoints 503 until then.
    META_APP_ID: str | None = None
    META_APP_SECRET: str | None = None
    META_CONFIG_ID: str | None = None  # Embedded Signup configuration id

    class Config:
        env_file = ".env"

settings = Settings()