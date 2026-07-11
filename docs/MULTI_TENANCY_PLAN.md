# AgentDine — Multi-Tenancy Plan (SaaS)

**Goal:** turn AgentDine from a single-restaurant system into a multi-tenant SaaS where many restaurants each get their own menu, inventory, orders, customers, and WhatsApp number — with **strict data isolation** (Restaurant A can never see Restaurant B).

## Locked decisions
- **WhatsApp:** ONE platform Meta app. Each restaurant registers their WhatsApp Business number; incoming messages are routed to the correct restaurant by the `phone_number_id` in the webhook payload. (Standard SaaS approach — easiest onboarding for SME owners.)
- **Auth:** Email + password login with **JWT**. Every dashboard/API request carries a token that scopes data to the caller's restaurant.
- **Onboarding:** **Self-serve** — restaurants sign up, set up their menu, and connect WhatsApp through the dashboard.

---

## Target architecture

Two independent tenant-resolution paths, both landing on a `restaurant_id`:

```
CUSTOMER PATH (WhatsApp):
  message → webhook → payload.metadata.phone_number_id → Restaurant → restaurant_id
                                                                          │
                                                             agents/menu/orders scoped

OWNER PATH (Dashboard):
  login → JWT{restaurant_id, user_id} → every API request → restaurant_id
                                                                │
                                                    all queries filtered
```

**Isolation principle:** `restaurant_id` is stored on **every** tenant-owned table (even where it could be derived via a join). Every read/write is filtered by the request's `restaurant_id`. This "tenant id on every row" pattern makes each query trivially scopeable and keeps us ready for Postgres Row-Level Security later.

---

## Data model changes

### New tables
- **`restaurants`** — the tenant.
  `id, name, slug (unique), phone_number_id (unique, nullable until WhatsApp connected), whatsapp_token (nullable — per-restaurant send token; falls back to platform token), timezone (default Asia/Karachi), currency (default PKR), is_active, subscription_status (trial/active/suspended), subscription_plan, created_at`
- **`users`** — dashboard accounts (one owner now; supports staff later).
  `id, email (unique), password_hash, restaurant_id (FK), role (owner/staff), created_at`

### Modified tables — add `restaurant_id` (FK → restaurants)
`menu_items`, `inventory`, `orders`, `order_items`, `customers`, `feedback`.

- **`customers`** — uniqueness changes from `phone` (global) to **`(restaurant_id, phone)`**. The same person ordering from two restaurants is two customer records; each restaurant owns its own customer relationship + saved address.

### Backfill (existing data)
Migration creates a **default restaurant** (`id=1`, "Demo Restaurant", using the current WhatsApp env config) and sets `restaurant_id=1` on all existing rows, then makes the columns `NOT NULL` and swaps the customer unique constraint. Existing seed data (menu + 1251 orders) all belong to the demo restaurant — nothing is lost.

---

## Phases

### M1 — Tenancy foundation (data)
- Add `Restaurant` + `User` models.
- Add `restaurant_id` to the six tenant tables.
- Migration: create tables → backfill default restaurant → set `restaurant_id` → `NOT NULL` → change customer unique constraint.
- Update `seed.py` / `seed_history.py` to attach to a restaurant.

### M2 — Auth (JWT)
- `POST /auth/signup` (self-serve): creates Restaurant + owner User, returns JWT.
- `POST /auth/login`: returns JWT.
- Password hashing (bcrypt/passlib), JWT issue/verify (python-jose).
- `get_current_restaurant()` FastAPI dependency → `restaurant_id` for every protected route.
- New deps: `passlib[bcrypt]`, `python-jose[cryptography]`.

### M3 — Scope the core (queries, agents, Redis)
- Thread `restaurant_id` through `AgentState` and the LangGraph nodes.
- Menu/kitchen/persistence/feedback/customer lookups all scoped by restaurant.
- **Redis keys namespaced per restaurant** (`agentdine:{restaurant_id}:session:...`, etc.) so sessions/locks/feedback windows never collide across tenants.
- Scope every read endpoint (menu, orders, customers, analytics, promotions) to the JWT's restaurant.
- Build **menu & inventory management** write endpoints (create/update/delete items, adjust stock, toggle availability) — these were the DASHBOARD_SPEC §9 "to add" list; onboarding needs them.
- Waiter prompt personalized with the restaurant's name.

### M4 — WhatsApp multi-number routing
- Resolve the tenant from `value.metadata.phone_number_id` in the webhook.
- Platform-level `verify_token` + `app_secret` (env); per-restaurant send token (fallback to platform).
- Reject/ignore messages to an unknown/unconnected number gracefully.

### M5 — Self-serve onboarding
- Signup → onboarding flow: restaurant profile → menu setup → connect WhatsApp (enter phone number ID + token).
- Frontend spec for Suleman: signup, login, onboarding wizard, and making every existing dashboard page tenant-aware (send JWT) + a menu-management screen.

### M6 — Isolation tests & hardening
- Cross-tenant isolation test suite: Restaurant A's token/number can never read or mutate B's data.
- Security pass over every query for a missing `restaurant_id` filter.
- (Future) Postgres Row-Level Security as defense-in-depth.

---

## Dependencies / sequencing
```
M1 ─► M2 ─► M3 ─► M4 ─► M6
                └─► M5 (needs M2 + M3 write endpoints)
```
M1 and M2 are the foundation. M3 is the biggest chunk (scoping everything). M4 and M5 build on it. M6 validates the whole thing.

## What Suleman builds (frontend)
- Signup + Login pages (JWT stored client-side, sent as `Authorization: Bearer`).
- Onboarding wizard (restaurant profile → menu → WhatsApp connect).
- Menu management screen (CRUD).
- Every existing dashboard page becomes tenant-scoped (just attach the token; responses are already filtered server-side).

## Risks & mitigations
- **Data leak via a missed filter** → the #1 risk. Mitigation: `restaurant_id` on every table, a single `get_current_restaurant` dependency, and dedicated isolation tests (M6).
- **Backfill on existing data** → mitigation: default-restaurant migration, reversible, seed is reproducible.
- **WhatsApp onboarding friction** → mitigation: platform app model; owner only pastes their phone number ID + token.

---

*Status: COMPLETE. M1–M6 all shipped and verified. AgentDine is a working multi-tenant SaaS with proven data isolation (see `tests/test_isolation.py`).*
