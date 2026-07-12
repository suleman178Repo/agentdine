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

_DEV_JWT_SECRET = "dev-insecure-change-me-in-production"


def validate_production_settings(s: Settings = settings) -> list[str]:
    """
    Return a list of fatal misconfigurations when running in production.
    Called at startup: the app refuses to boot with dev-grade secrets so a
    careless deploy can never expose customer data.
    """
    if s.APP_ENV != "production":
        return []
    problems = []
    if s.JWT_SECRET_KEY == _DEV_JWT_SECRET or len(s.JWT_SECRET_KEY) < 32:
        problems.append("JWT_SECRET_KEY is the dev default or too short (need 32+ random chars)")
    if not s.WHATSAPP_APP_SECRET:
        problems.append("WHATSAPP_APP_SECRET is unset (webhook signatures would not be verified)")
    if "password@localhost" in s.DATABASE_URL:
        problems.append("DATABASE_URL still uses the default local password")
    return problems