# AgentDine — Platform Admin Panel Spec (Founders)

A **separate** dashboard from the restaurant-owner one: this is the founders' cross-tenant view. Same API base; different role.

## Auth
- Admins log in through the normal `POST /auth/login`. The response has `"role": "platform_admin"` and `"restaurant_id": null` — route those users to the admin panel instead of the owner dashboard.
- Admin accounts are created **only** on the server: `python -m backend.create_admin <email> <password>`. There is no admin signup UI.
- All `/admin/*` calls send the JWT as usual. Non-admins get `403`.

## Pages

### 1. Overview — `GET /admin/overview`
```json
{ "restaurants": { "total": 2, "active": 2, "whatsapp_connected": 1,
                   "pending_whatsapp_setup": 0, "signups_7d": 2 },
  "orders": { "last_24h": 7, "last_7d": 105, "last_30d": 482, "gmv_30d": 418910.0 },
  "generated_at": "..." }
```
KPI tiles: Restaurants (total/active), WhatsApp connected, Signups this week, Orders 24h/7d/30d, **GMV 30d** (Rs value processed through the platform — the investor number). Red badge on `pending_whatsapp_setup` > 0 → links to the queue.

### 2. Restaurants — `GET /admin/restaurants`
Table, one row per tenant:
`name, owner_email, cuisine, is_active, subscription_status/plan, whatsapp_connected, whatsapp_setup_pending, menu_items, orders_30d, revenue_30d, last_order_at, created_at`.
Sort by `created_at` desc (newest signups first). Row click → detail.

### 3. Restaurant detail — `GET /admin/restaurants/{id}`
Full profile + `users[]` (emails/roles) + `orders_30d`, `revenue_30d`, `menu_items`, onboarding signals (`bot_tested_at`, `whatsapp_setup_request`).

**Controls** — `PATCH /admin/restaurants/{id}` with any of:
- `is_active` (false = **suspend**: locks the owner out of all tenant APIs *and* stops their WhatsApp routing instantly; true = reactivate)
- `subscription_status` (`trial|active|suspended`), `subscription_plan`
- `phone_number_id` + `whatsapp_token` — completes a **managed WhatsApp setup** for them (409 if the number belongs to another tenant; clears their pending request)
Suspend needs a confirm modal — it takes a restaurant offline.

### 4. WhatsApp setup queue — `GET /admin/setup-requests`
```json
{ "requests": [ { "restaurant_id": 7, "restaurant_name": "...", "owner_email": "...",
                  "whatsapp_number": "+92300...", "requested_since": "..." } ], "total": 1 }
```
The managed-onboarding work queue. Each row: "Connect" button → opens the detail PATCH with `phone_number_id` (founder gets it from the Meta console per `docs/META_SETUP.md`). **Poll this or check daily — these are waiting customers.**
