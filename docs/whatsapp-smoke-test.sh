#!/usr/bin/env bash

set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:8000}"
VERIFY_TOKEN="${WHATSAPP_VERIFY_TOKEN:-}"

if [[ -z "${VERIFY_TOKEN}" ]]; then
  echo "Missing WHATSAPP_VERIFY_TOKEN in environment."
  echo "Usage: WHATSAPP_VERIFY_TOKEN=... bash docs/whatsapp-smoke-test.sh [BASE_URL]"
  exit 1
fi

echo "== 1) Health check =="
curl -sS "${BASE_URL}/health"
echo
echo

echo "== 2) Webhook readiness status =="
curl -sS "${BASE_URL}/webhook/status"
echo
echo

echo "== 3) Verify token success =="
curl -sS -i "${BASE_URL}/webhook?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=smoke123"
echo
echo

echo "== 4) Verify token failure =="
curl -sS -i "${BASE_URL}/webhook?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=smoke123"
echo
echo

echo "== 5) Ignore status payload =="
curl -sS -X POST "${BASE_URL}/webhook" \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"statuses":[{"id":"wamid.status-smoke","status":"delivered"}]}}]}]}'
echo
echo

echo "== 6) Ignore non-text message payload =="
curl -sS -X POST "${BASE_URL}/webhook" \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"messages":[{"id":"wamid.nontext-smoke","from":"923001110000","type":"image"}]}}]}]}'
echo
echo

echo "== 7) Retry behavior demo (same message_id twice) =="
PAYLOAD='{"entry":[{"changes":[{"value":{"messages":[{"id":"wamid.retry-smoke","from":"923001110000","type":"text","text":{"body":"menu"}}]}}]}]}'
curl -sS -X POST "${BASE_URL}/webhook" -H "Content-Type: application/json" -d "${PAYLOAD}"
echo
curl -sS -X POST "${BASE_URL}/webhook" -H "Content-Type: application/json" -d "${PAYLOAD}"
echo
echo

echo "Smoke test completed."
