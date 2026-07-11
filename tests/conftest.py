"""
Shared test fixtures and — critically — test database isolation.

The test suite recreates schema with Base.metadata.drop_all/create_all. If tests
ran against the development database that would destroy all menu, order, and
forecast-history data. So BEFORE any backend module is imported we repoint
DATABASE_URL (and REDIS_URL) at a dedicated test database, creating it if needed.
This must happen at import time, because backend.db.database builds its engine
from settings the moment it is first imported.
"""
import os

import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

# --- Redirect to isolated test backends (must precede backend imports) ------- #
_DEV_DB = os.environ.get("DATABASE_URL", "postgresql://admin:password@localhost:5432/agentdine")
_TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql://admin:password@localhost:5432/agentdine_test")
os.environ["DATABASE_URL"] = _TEST_DB
os.environ["REDIS_URL"] = os.environ.get("TEST_REDIS_URL", "redis://localhost:6379/1")


def _ensure_test_database() -> None:
    """CREATE DATABASE agentdine_test if it does not already exist."""
    # Connect to the default maintenance DB to issue CREATE DATABASE.
    admin_url = _TEST_DB.rsplit("/", 1)[0] + "/postgres"
    db_name = _TEST_DB.rsplit("/", 1)[1]
    conn = psycopg2.connect(admin_url)
    conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
    try:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
        if not cur.fetchone():
            cur.execute(f'CREATE DATABASE "{db_name}"')
        cur.close()
    finally:
        conn.close()


_ensure_test_database()

# Safe to import backend now — engine will bind to the test database.
import pytest  # noqa: E402
from backend.agents.graph import redis_client  # noqa: E402
from backend.db.database import engine  # noqa: E402

# Clear every AgentDine Redis key (locks, sessions, feedback windows, analytics
# cache) — keys are namespaced per restaurant (agentdine:{id}:...), so a single
# wildcard is the robust way to isolate tests.
_KEY_PATTERNS = ["agentdine:*"]


@pytest.fixture(autouse=True)
def clear_redis_state():
    """Wipe AgentDine Redis keys before/after each test for isolation."""
    def _wipe():
        try:
            for pattern in _KEY_PATTERNS:
                keys = list(redis_client.scan_iter(match=pattern))
                if keys:
                    redis_client.delete(*keys)
        except Exception:
            pass

    _wipe()
    yield
    _wipe()
    # Safety net: close any pooled/leaked DB connections so a session a test
    # forgot to close cannot hold a lock that blocks the next test's drop_all.
    try:
        engine.dispose()
    except Exception:
        pass
