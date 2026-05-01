# AgentDine WhatsApp Go-Live Checklist (Phase 2.3)

Use this checklist when your Meta Business account is unblocked and you are ready to connect real WhatsApp traffic.

## 1) Meta Dashboard Setup

- In Meta app, add product: `WhatsApp`.
- In app webhook settings, subscribe to the WhatsApp object fields:
  - `messages`
  - `message_template_status_update` (optional but useful)
- Set callback URL to your public backend URL:
  - `https://<your-public-domain>/webhook`
- Set verify token to exactly your backend env value:
  - `WHATSAPP_VERIFY_TOKEN`

## 2) Required Environment Variables

Ensure these exist in `.env` on the deployed server:

- `WHATSAPP_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET` (recommended for signature validation)
- `REDIS_URL`
- `DATABASE_URL`
- `GROQ_API_KEY`

## 3) Backend Readiness Checks

Run these before linking Meta:

- `GET /health` should return `{"status":"ok"}`
- `GET /webhook/status` should return:
  - `"status":"ok"`
  - `"verify_token_configured": true`
  - `"whatsapp_token_configured": true`
  - `"phone_number_id_configured": true`
- Strongly recommended: `"app_secret_configured": true`

## 4) Verify Callback Handshake

Meta will call:

- `GET /webhook?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...`

Expected behavior:

- Correct token -> HTTP 200 and plain text challenge body
- Wrong token -> HTTP 403

## 5) Message Processing Behavior (Current Design)

- Processes only inbound text messages
- Ignores message status updates (`delivered`, `read`, etc.)
- Ignores non-text inbound types (image, audio, document, etc.)
- Uses Redis-backed idempotency for duplicate event IDs
- Releases event lock if processing fails, so retry is possible

## 6) Failure Runbook

### A) `403 Invalid webhook signature`

- Cause: invalid or missing `X-Hub-Signature-256` while `WHATSAPP_APP_SECRET` is set
- Action:
  - Confirm Meta app secret in `.env`
  - Confirm request body is unmodified by any proxy layer
  - Retry with correct signature

### B) Duplicate event storm

- Symptom: many `duplicates_skipped`
- Action:
  - This is expected under Meta retries
  - Confirm same `message_id` is being skipped only once processed

### C) Outbound send failures (`failed > 0`)

- Common causes:
  - expired `WHATSAPP_TOKEN`
  - wrong `WHATSAPP_PHONE_NUMBER_ID`
  - messaging permission/template restrictions
- Action:
  - Check webhook logs for `whatsapp_send_failed` details
  - fix token/phone ID/permissions and retry

### D) Redis unavailable

- Symptom: warning `redis_idempotency_unavailable`
- Current fallback:
  - in-memory idempotency is used
- Action:
  - restore Redis quickly (recommended for production)

## 7) Immediate Post-Go-Live Tests

- Send one text from a real phone to business number
- Confirm:
  - reply arrives on phone
  - order flow still works for confirmation messages
  - customer profile updates in DB
  - `/orders` records `order_source="whatsapp"`
