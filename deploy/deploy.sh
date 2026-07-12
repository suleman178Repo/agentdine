#!/usr/bin/env bash
# AgentDine — one-command production deploy/update.
# Usage (on the VPS, from the repo root):  ./deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env"

echo "==> Pulling latest code"
git pull --ff-only

echo "==> Building API image"
$COMPOSE build api

echo "==> Starting database + redis"
$COMPOSE up -d db redis

echo "==> Running database migrations"
$COMPOSE run --rm api alembic upgrade head

echo "==> Starting full stack"
$COMPOSE up -d

echo "==> Waiting for API health"
for i in $(seq 1 20); do
    if curl -fsS http://127.0.0.1:8000/health >/dev/null 2>&1; then
        echo "==> DEPLOYED OK — $(curl -fsS http://127.0.0.1:8000/health)"
        exit 0
    fi
    sleep 3
done

echo "!! API did not become healthy — recent logs:" >&2
$COMPOSE logs --tail 50 api >&2
exit 1
