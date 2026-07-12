from backend.core.config import Settings, validate_production_settings, _DEV_JWT_SECRET


def _settings(**overrides):
    base = dict(
        DATABASE_URL="postgresql://admin:s3cureRandomPw@db:5432/agentdine",
        REDIS_URL="redis://redis:6379",
        GROQ_API_KEY="k",
        WHATSAPP_TOKEN="t",
        WHATSAPP_PHONE_NUMBER_ID="p",
        WHATSAPP_VERIFY_TOKEN="v",
        WHATSAPP_APP_SECRET="app-secret",
        JWT_SECRET_KEY="a" * 40,
        APP_ENV="production",
    )
    base.update(overrides)
    return Settings(_env_file=None, **base)


def test_dev_mode_never_blocks():
    s = _settings(APP_ENV="development", JWT_SECRET_KEY=_DEV_JWT_SECRET, WHATSAPP_APP_SECRET=None)
    assert validate_production_settings(s) == []


def test_production_with_good_settings_passes():
    assert validate_production_settings(_settings()) == []


def test_production_rejects_dev_jwt_secret():
    problems = validate_production_settings(_settings(JWT_SECRET_KEY=_DEV_JWT_SECRET))
    assert any("JWT_SECRET_KEY" in p for p in problems)


def test_production_rejects_short_jwt_secret():
    problems = validate_production_settings(_settings(JWT_SECRET_KEY="short"))
    assert any("JWT_SECRET_KEY" in p for p in problems)


def test_production_requires_whatsapp_app_secret():
    problems = validate_production_settings(_settings(WHATSAPP_APP_SECRET=None))
    assert any("WHATSAPP_APP_SECRET" in p for p in problems)


def test_production_rejects_default_db_password():
    problems = validate_production_settings(
        _settings(DATABASE_URL="postgresql://admin:password@localhost:5432/agentdine"))
    assert any("DATABASE_URL" in p for p in problems)
