# AgentDine — Owner Dashboard Specification

**For:** Suleman Tariq (frontend / Next.js dashboard)
**From:** Hassnain (backend / API)
**Status:** Backend is built and running. Every endpoint below is live and returns the exact shape shown.

This is your complete build reference. Every widget you need is backed by a real endpoint documented here with its exact response fields, the chart/component that consumes it, and its empty/loading/error states. If something you need isn't here, check **§9 (endpoints still to be added)** — ping me and I'll build it.

---

## 0. Authentication (do this first)

AgentDine is multi-tenant: each restaurant only ever sees its own data. Every dashboard request must carry a JWT.

**Sign up** (self-serve) — `POST /auth/signup`
```json
// request
{ "email": "owner@restaurant.pk", "password": "min 6 chars", "restaurant_name": "Karachi Biryani House" }
// response 201
{ "access_token": "eyJ...", "token_type": "bearer", "restaurant_id": 2,
  "restaurant_name": "Karachi Biryani House", "email": "owner@restaurant.pk",
  "role": "owner" }
```
**Routing by role:** after login check `role`. `"owner"`/`"staff"` → the restaurant dashboard (this spec). `"platform_admin"` (`restaurant_id` will be `null`) → the **founder admin panel** (see `docs/ADMIN_PANEL_SPEC.md`). Admin accounts never come from signup.

**Log in** — `POST /auth/login` → same response shape.
```json
{ "email": "owner@restaurant.pk", "password": "..." }
```
- Wrong credentials → `401`. Duplicate email on signup → `409`. Invalid email → `422`.

**Current account** — `GET /auth/me` (send the token) → `{ user, restaurant }`.

**Change password** — `POST /auth/change-password` with `{ "current_password", "new_password" }` (auth required; wrong current → `401`). Add it to a Settings page.

**Rate limits:** login/signup are rate-limited (10 tries per account / 15 min) → `429` with a "try again later" message — handle it in the login form.

**Using the token:** store `access_token` client-side (e.g. httpOnly cookie or memory) and send it on **every** API call:
```
Authorization: Bearer <access_token>
```
- Missing token → `403`. Invalid/expired token → `401`. Tokens expire after 7 days — on `401`, redirect to login.
- All the data endpoints below are (being) scoped to the token's restaurant, so you never pass `restaurant_id` yourself — it comes from the token.

**Suggested pages:** Signup, Login. On load, if no valid token → Login. Keep the token in an auth context/provider and attach it via a fetch wrapper.

---

## 1. How to run the backend (so you can develop against real data)

```bash
# from the repo root
docker-compose up -d                 # starts Postgres + Redis
source .venv/bin/activate
alembic upgrade head                 # create/upgrade tables
python -m backend.seed               # menu + inventory
python -m backend.seed_history       # 90 days of synthetic orders (for charts/forecasts)
uvicorn backend.main:app --reload    # API on http://localhost:8000
```

Open **http://localhost:8000/docs** — interactive Swagger UI listing every endpoint. Use it to poke responses while building.

> The synthetic history (`seed_history`) is what makes the charts, forecasts, and discounts show real-looking data. Run it once.

---

## 2. Conventions (read once)

| Thing | Value |
|---|---|
| **Base URL** | `http://localhost:8000` (configurable; may be `:8010` on some machines) |
| **Auth** | JWT. Sign up / log in, then send `Authorization: Bearer <token>` on every request. See §0. |
| **CORS** | Enabled for `http://localhost:3000` and `:127.0.0.1:3000`. Set `DASHBOARD_ORIGINS` env (CSV) to add more. |
| **Content type** | `application/json` for all requests/responses |
| **Timestamps** | ISO-8601 **UTC**, e.g. `2026-07-11T10:38:00.008696`. Format to local time in the UI. |
| **Currency** | Pakistani Rupee. Values are plain numbers (e.g. `430.0`). Render as `Rs. 430`. |
| **`days` params** | Most analytics take `?days=N` (1–365). Default 30. Wire this to a global date-range selector. |
| **Errors** | Standard HTTP codes. Body: `{"detail": "message"}`. 422 = bad query param. |

**Recommended libraries:** Recharts (charts), SWR or React Query (fetching + polling), TailwindCSS (given). All examples below are framework-agnostic JSON.

---

## 3. Suggested dashboard structure (information architecture)

Seven areas. Build them as routes/tabs:

1. **Overview** — KPIs + sales trend + today's prep brief + alerts
2. **Sales & Forecasting** — revenue/orders over time, top items, peak hours, per-item forecast
3. **Inventory** — stock table, low-stock alerts, prep recommendations
4. **Feedback** — average rating, distribution, sentiment, recent reviews
5. **Customers** — customer list with tags, customer detail
6. **Promotions** — end-of-day discount plan + broadcast
7. **Live Orders** — recent orders feed
8. **Conversations** — read every chat the AI waiter has with customers

Each section below maps to endpoints.

---

## 4. Page-by-page spec

### 4.1 Overview page

**KPI cards** — `GET /analytics/summary?days=30`
```json
{
  "window_days": 30,
  "total_orders": 492,
  "total_revenue": 428170.0,
  "average_order_value": 870.26,
  "items_sold": 1507
}
```
Four stat tiles: Total Revenue (Rs), Total Orders, Avg Order Value (Rs), Items Sold.
- **Loading:** skeleton tiles.
- **Empty (new restaurant, 0 orders):** `total_orders: 0`, `average_order_value: 0`, revenue `0`. Show "No sales yet in this period" — don't divide-by-zero anywhere (backend already guards it).

**Sales trend chart** — `GET /analytics/sales-timeseries?days=30`
```json
{ "days": 30, "series": [ { "date": "2026-07-10", "orders": 18, "revenue": 12240.0 }, ... ] }
```
- **Chart:** line or area chart. X = `date`, Y = `revenue` (primary) with an optional second line for `orders`.
- The series is **gap-filled** — every date in range is present, days with no sales are `0`. So no missing-point handling needed.
- **Loading:** shimmer over chart area. **Empty:** flat line at 0 with a friendly note.

**Today's prep brief (top items)** — `GET /analytics/prep-brief?horizon=1` → see §4.3.
Show a compact widget of the top 3–5 "prepare more" items.

**Alerts strip** — `GET /analytics/low-stock` → see §4.3. Red badge with count of low/out-of-stock items.

> **Perf note:** `prep-brief` is the one slow endpoint (~2s cold) because it runs Prophet per item. The backend caches it in Redis for 30 min, so only the first call each half-hour is slow. Show a spinner on first load; subsequent loads are instant.

---

### 4.2 Sales & Forecasting page

**Top-selling items** — `GET /analytics/top-items?days=30&limit=10`
```json
{ "days": 30, "items": [
  { "menu_item_id": 1, "name": "Zinger Burger", "category": "Burgers", "quantity_sold": 160, "revenue": 56000.0 }, ...
] }
```
- **Chart:** horizontal bar chart ranked by `quantity_sold`. Tooltip shows `revenue`.
- **Empty:** `items: []` → "No sales in this period."

**Peak hours** — `GET /analytics/peak-hours?days=30`
```json
{ "days": 30, "hours": [ { "hour": 0, "orders": 0 }, ... { "hour": 13, "orders": 68 }, ... ] }
```
- Always exactly **24 entries** (hour 0–23), zero-filled. Chart: bar/heat strip by hour. Highlight the max (staffing insight).

**Per-item demand forecast** — `GET /analytics/forecast/{menu_item_id}?horizon=7`
```json
{
  "menu_item_id": 1, "name": "Zinger Burger", "status": "ok", "history_days": 91,
  "forecast": [
    { "date": "2026-07-12", "predicted_quantity": 6, "lower": 2, "upper": 9 }, ...
  ]
}
```
- **Chart:** line for `predicted_quantity` with a shaded band between `lower` and `upper` (confidence interval).
- Add a dropdown of menu items (from `GET /menu`) to pick which item to forecast.
- **IMPORTANT — handle `status`:** `"ok"` = Prophet forecast; `"ok_fallback"` = simpler weekday-average forecast (render the same, optionally a small "estimate" badge); `"insufficient_history"` (a brand-new item with < 14 days of data) = `forecast` is `[]` → show "Not enough history to forecast yet" instead of an empty chart.
- Cached 30 min in Redis (fast after first call).

---

### 4.3 Inventory page

**Full stock table** — `GET /menu`
```json
{ "menu": [
  { "id": 11, "name": "Pepsi", "name_urdu": "پیپسی", "price": 80.0, "category": "Drinks",
    "is_available": true, "stock": 40, "low_stock": false }, ...
], "total_items": 13 }
```
- Table columns: name (+ `name_urdu`), category, price, `stock`, availability.
- Row highlight when `low_stock: true`. Badge "Out of stock" when `stock == 0`.

**Low-stock alerts** — `GET /analytics/low-stock`
```json
{ "alerts": [
  { "menu_item_id": 8, "name": "Chicken Biryani", "category": "Rice",
    "quantity_available": 0, "low_stock_threshold": 8, "out_of_stock": true }
] }
```
- List/table of items at or below threshold. Sort out-of-stock first (`out_of_stock: true`). **Empty `alerts: []`** → green "All items well stocked."

**Prep recommendations** — `GET /analytics/prep-brief?horizon=1`
```json
{
  "generated_at": "2026-07-11T10:25:00", "horizon_days": 1,
  "items": [
    { "menu_item_id": 8, "name": "Chicken Biryani", "category": "Rice",
      "predicted_demand": 5, "current_stock": 0, "recommended_prep_quantity": 5,
      "recommendation": "prepare_more", "forecast_status": "ok" }, ...
  ]
}
```
- Table sorted by `recommended_prep_quantity` desc (most urgent first).
- **`recommendation` enum → UI:**
  - `prepare_more` → orange/red "Prepare N more" (N = `recommended_prep_quantity`)
  - `sufficient_stock` → green "Enough"
  - `not_enough_data` → grey "No forecast yet" (`predicted_demand` will be `null`)
- `predicted_demand` is `null` when `forecast_status != "ok"` — guard your rendering.

---

### 4.4 Feedback page

`GET /analytics/feedback?days=30&limit=20`
```json
{
  "summary": {
    "window_days": 30, "total_responses": 2, "average_rating": 3.5,
    "rating_distribution": { "1": 0, "2": 1, "3": 0, "4": 0, "5": 1 },
    "sentiment_distribution": { "positive": 1, "neutral": 0, "negative": 1 }
  },
  "recent": [
    { "id": 2, "order_id": 1276, "customer_phone": "+923005554433",
      "rating": 2, "sentiment": "negative", "comment": "bakwas tha bura experience 2",
      "created_at": "2026-07-11T10:25:49" }, ...
  ]
}
```
- **Big number:** `average_rating` as stars (may be `null` if no ratings yet → show "—").
- **Bar chart:** `rating_distribution` (keys "1".."5" → counts).
- **Donut:** `sentiment_distribution` (positive=green, neutral=grey, negative=red).
- **Recent reviews list:** each `recent[]` item — show `rating` (stars), `sentiment` chip, `comment` (may be Urdu script — render RTL-friendly), relative time from `created_at`, and link `order_id` to the order.
- `rating` and `sentiment` can be `null` on an entry (rare). Guard.

---

### 4.5 Customers page

**List** — `GET /customers`
```json
{ "customers": [
  { "id": 41, "phone": "+923006667778", "name": "Ali", "address": "House 12 Street 5 DHA Lahore",
    "total_orders": 1, "total_spent": 430.0, "first_order_at": "...", "last_order_at": "...",
    "tag": "new", "created_at": "..." }
], "total": 41 }
```
- Table: phone, `name` (nullable → show phone), `address` (nullable — last used delivery address), `total_orders`, `total_spent` (Rs), `tag`, last order (relative time).
- **Sorting:** `?sort=recent` (default) | `?sort=orders` (most orders — "top customers") | `?sort=spent` (biggest spenders). Add a sort dropdown; also show `is_blacklisted` badge + `failed_deliveries` strikes.
- **`tag` enum → colored chip:** `new` (blue), `active` (green), `vip` (gold), `inactive` (grey). Filter/sort by tag.

**Detail** — `GET /customers/{customer_id}`
```json
{ "id": 41, "phone": "...", "name": "Ali", "address": "House 12 Street 5 DHA Lahore",
  "total_orders": 1, "total_spent": 430.0,
  "first_order_at": "...", "last_order_at": "...", "tag": "new", "created_at": "...",
  "recent_orders": [ { "id": 1252, "status": "confirmed", "total_amount": 430.0,
    "order_source": "whatsapp", "delivery_address": "House 12 Street 5 DHA Lahore", "created_at": "..." } ] }
```
- `address` is the customer's remembered delivery address (the AI reuses it on repeat orders — "same address as before?"). Nullable.
- Profile header + `recent_orders` list (last 10). 404 if id not found → show "Customer not found".

---

### 4.6 Promotions page

**Owner controls (settings panel):** `PATCH /restaurant` with `eod_discounts_enabled` (on/off toggle) and `eod_max_discount_pct` (0–100 cap slider). When disabled, the plan returns `enabled: false` with zero items — show "End-of-day discounts are turned off" + a link to settings.

**Discount plan** — `GET /promotions/eod-discounts` (response now includes `enabled`)
```json
{
  "generated_at": "...", "item_count": 8,
  "discounts": [
    { "menu_item_id": 5, "name": "Beef Shawarma", "category": "Shawarma",
      "quantity_available": 15, "avg_daily_sales": 4.3, "days_of_cover": 3.5,
      "original_price": 280.0, "discount_pct": 30, "discounted_price": 196.0 }, ...
  ],
  "broadcast_message": "🌙 *Aaj ki Special Deals!* ...\n• Beef Shawarma: Rs.280 → *Rs.196* (30% off)\n..."
}
```
- Table of `discounts`: name, stock, `days_of_cover`, original → discounted price, `discount_pct` badge (color by tier: 30%=red, 20%=orange, 10%=yellow).
- **Broadcast preview panel:** render `broadcast_message` (it's WhatsApp markdown — `*bold*`, newlines). Add a "Copy" button.
- **Empty `discounts: []` / `item_count: 0`** → "No clearance needed today — stock is well matched to demand." `broadcast_message` will be `null`.

**Send broadcast** — `POST /promotions/eod-broadcast`
```json
// request body (all optional)
{ "dry_run": true, "days_active": 30, "limit": 100 }
```
- **Always call with `dry_run: true` first** and show the preview:
  ```json
  { "status": "dry_run", "would_send": 41,
    "recipients": ["+92300...", ...], "message": "🌙 ..." }
  ```
  Show "This will message N customers" + recipient count + the message.
- Only on explicit confirm, POST with `dry_run: false`:
  ```json
  { "status": "sent", "sent": 39, "failed": 2, "recipient_count": 41 }
  ```
  Show a success toast with `sent`/`failed`.
- If no discounts: `{ "status": "no_discounts", "sent": 0, "recipients": [] }`.
- **UX:** put a confirmation modal before the real send — this messages real customers.

---

### 4.7 Live Orders page

`GET /orders`
```json
{ "orders": [
  { "id": 1252, "customer_phone": "+923006667778", "status": "confirmed",
    "total_amount": 430.0, "order_source": "whatsapp", "delivery_address": "House 12 Street 5 DHA Lahore",
    "created_at": "...", "items_count": 2 }
], "total": 1252 }
```
- Reverse-chronological feed (newest first). Columns: id, phone, status, total (Rs), `order_source` (chip: `whatsapp` / `dashboard`), `delivery_address` (nullable), items count, time.
- **Pagination:** `?limit=` (default 100, max 500) and `?offset=`; response includes `total`, `limit`, `offset`. `/customers` paginates the same way (default 200).
- **Refresh:** poll every ~15–30s (SWR `refreshInterval`) so new WhatsApp orders appear. There's no websocket; polling is fine.
- **Upselling / pairings (optional widget):** `GET /analytics/pairings/{menu_item_id}?limit=3` returns "frequently bought together" for a menu item — nice for a product-detail popover.
  ```json
  { "menu_item_id": 1, "pairings": [ { "menu_item_id": 11, "name": "7Up", "category": "Drinks", "times_bought_together": 39 } ] }
  ```

---

## 5. Full endpoint quick-reference

| Method | Path | Query | Returns |
|---|---|---|---|
| GET | `/health` | — | `{status}` |
| GET | `/menu` | — | `{menu[], total_items}` |
| GET | `/orders` | — | `{orders[], total}` |
| POST | `/orders` | body | created order (dashboard-created orders) |
| GET | `/customers` | — | `{customers[], total}` |
| GET | `/customers/{id}` | — | customer + `recent_orders[]` |
| GET | `/analytics/summary` | `days` | KPIs |
| GET | `/analytics/sales-timeseries` | `days` | `{days, series[]}` |
| GET | `/analytics/top-items` | `days,limit` | `{days, items[]}` |
| GET | `/analytics/peak-hours` | `days` | `{days, hours[24]}` |
| GET | `/analytics/low-stock` | — | `{alerts[]}` |
| GET | `/analytics/prep-brief` | `horizon` | `{generated_at, items[]}` |
| GET | `/analytics/forecast/{id}` | `horizon` | forecast (+`status`) |
| GET | `/analytics/pairings/{id}` | `limit` | `{pairings[]}` |
| GET | `/analytics/feedback` | `days,limit` | `{summary, recent[]}` |
| GET | `/promotions/eod-discounts` | — | discount plan + message |
| POST | `/promotions/eod-broadcast` | body | dry-run preview or send result |
| POST | `/auth/signup` `/auth/login` | body | JWT + role (§0) |
| GET | `/auth/me` | — | user + restaurant |
| GET/PATCH | `/restaurant` | body | profile incl. cuisine, loyalty, notification_phone (§9) |
| GET | `/restaurant/onboarding` | — | wizard checklist + progress (§9) |
| POST | `/menu` · PATCH `/menu/{id}` · PATCH `/menu/{id}/stock` · DELETE `/menu/{id}` | body | menu management (§9) |
| POST | `/menu/import` (+`/confirm`) | body | AI menu import preview/create (§9) |
| POST | `/chat/test` | body | sandbox chat with own bot (§9) |
| GET | `/restaurant/whatsapp/es-config` · POST `.../embedded-signup` · POST `.../request-setup` · PATCH `/restaurant/whatsapp` | body | WhatsApp connect paths (§9 step 4) |
| GET | `/orders/{id}` | — | order detail + items (§10) |
| PATCH | `/orders/{id}/status` | body | lifecycle transitions (§10) |
| POST/DELETE | `/customers/{id}/blacklist` | — | blacklist override (§10) |
| GET | `/orders/stream` | `token` | SSE live order events (§11) |

---

## 6. Data quirks & gotchas (please read)

- **Nulls to guard:** `average_rating`, `predicted_demand`, `broadcast_message`, customer `name`, feedback `rating`/`sentiment` can all be `null`.
- **Forecast/prep `status`:** always branch on `status`/`forecast_status`. `insufficient_history`/`not_enough_data` → show a message, not an empty chart.
- **First `prep-brief` call is ~2s** (Prophet); cached 30 min after. Everything else is instant.
- **Peak-hours & timeseries are pre-zero-filled** — no client-side gap filling needed.
- **Currency** = Rupees, plain numbers. **Times** = UTC ISO — convert to local.
- **Urdu text** (`name_urdu`, some `comment`s) — ensure your fonts/containers handle RTL/Nastaʿlīq gracefully.
- **`order_source`** distinguishes `whatsapp` (from the AI) vs `dashboard` (manually entered).

---

## 7. Design / UX notes

- **Tag colors:** new=blue, active=green, vip=gold, inactive=grey.
- **Sentiment colors:** positive=green, neutral=grey, negative=red.
- **Discount tiers:** 30%=red, 20%=orange, 10%=yellow.
- **Global date range** selector driving the `days` param across analytics pages (7 / 30 / 90).
- **Polling** (SWR `refreshInterval`): Orders 15–30s; analytics 60s+; forecasts/prep-brief on demand (they're cached server-side anyway).

---

## 8. A minimal fetch example (for reference)

```ts
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function getSummary(days = 30) {
  const res = await fetch(`${API}/analytics/summary?days=${days}`);
  if (!res.ok) throw new Error(`summary ${res.status}`);
  return res.json();
}
```

---

## 9. Onboarding & menu management (BUILT)

AgentDine is now multi-tenant: an owner signs up, builds their menu, and connects WhatsApp — all self-serve. Build these screens:

### Onboarding wizard (BUILD THIS AS A GUIDED FLOW) ⭐

**Checklist / progress** — `GET /restaurant/onboarding`
```json
{ "steps": [
    { "key": "profile",  "title": "Restaurant profile",  "done": true,  "hint": "..." },
    { "key": "menu",     "title": "Add your menu",       "done": true,  "hint": "..." },
    { "key": "bot_test", "title": "Test your AI waiter", "done": true,  "hint": "..." },
    { "key": "whatsapp", "title": "Connect WhatsApp",    "done": false, "hint": "..." }
  ],
  "completed": 3, "total": 4, "progress_pct": 75, "is_live": false, "menu_items": 7 }
```
Render as a wizard with a progress bar; each step links to its screen. `is_live` = menu exists **and** WhatsApp connected → show a green "You're live!" banner.

**Step 1 — Profile** — `GET /restaurant`, `PATCH /restaurant` (`name`, `cuisine`, `timezone`, `currency`, `notification_phone`, loyalty settings). **`cuisine` matters:** it personalizes the AI waiter ("waiter of *Napoli Pizza House*, an Italian pizza restaurant"). The step is `done` once cuisine is set.

**Step 2 — Menu (two ways):**
- Manual CRUD (below), **or the magic path:**
- **AI import** — `POST /menu/import` with `{ "text": "<pasted raw menu>", "dry_run": true }` →
  ```json
  { "status": "preview", "count": 7, "items": [
      { "name": "Mutton Chops", "name_urdu": "مٹن چانپ", "price": 950.0,
        "category": "BBQ", "is_perishable": true }, ... ] }
  ```
  Show the preview as an **editable table** (fix names/prices, `price` may be `null` — owner must fill it), then bulk-create the edited rows via `POST /menu/import/confirm` with `{ "items": [ ...MenuItemCreate rows... ] }` (each row may include `initial_stock`, `low_stock_threshold`).
  Shortcut: `dry_run: false` creates priced items immediately and returns `skipped[]` for unpriced ones. Extraction failure → `502` (show "couldn't read that menu, try cleaner text").

**Step 3 — Test your AI waiter (sandbox)** — `POST /chat/test` with `{ "message": "..." }` (authenticated; no phone needed). Build a small chat UI. The full pipeline runs — real menu, prices, kitchen validation — but **orders are never saved**; confirmations come back with `🧪 (Test mode — order NOT saved)` and `order_saved: {"order_id": null, "sandbox": true}`. First call marks the checklist step done.

**Step 4 — Connect WhatsApp (three paths, in priority order):**

*a) Embedded Signup (the one-click button — build this UI):*
1. `GET /restaurant/whatsapp/es-config` → `{ configured, app_id, config_id }`. If `configured: false`, hide the button and show path (b).
2. Load Meta's JS SDK and launch the popup:
```html
<script async defer src="https://connect.facebook.net/en_US/sdk.js"></script>
<script>
  window.fbAsyncInit = () => FB.init({ appId: APP_ID, version: "v20.0" });
  function connectWhatsApp() {
    FB.login(resp => {
      const code = resp?.authResponse?.code;
      if (code) postEmbeddedSignup(code);          // step 3
    }, {
      config_id: CONFIG_ID,
      response_type: "code",
      override_default_response_type: true,
      extras: { setup: {} },
    });
  }
</script>
```
3. `POST /restaurant/whatsapp/embedded-signup` with `{ "code": "<from popup>" }` →
   `{ "status": "connected", "phone_number_id": "...", "display_phone_number": "+92 300 ...", "registered": true }`.
   Errors: `503` = platform not configured yet (show path b), `502` = Meta rejected the exchange (show retry), `409` = number already used by another restaurant.

*b) Managed setup (fallback while ES is pending Meta approval):*
`POST /restaurant/whatsapp/request-setup` with `{ "whatsapp_number": "+9230012345678" }` → "We'll connect it within 24 hours." `GET /restaurant` then returns `whatsapp_setup_pending: true` — show a yellow *Pending setup* badge until `whatsapp_connected` flips true.

*c) Manual (advanced users):* `PATCH /restaurant/whatsapp` with `{ "phone_number_id", "whatsapp_token" }`. Duplicate number → `409`.

### Menu & inventory management
All require auth; all scoped to the caller's restaurant.

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/menu?include_unavailable=true` | — | management view lists archived items too |
| POST | `/menu` | `{name, price, category, name_urdu?, is_perishable?, initial_stock?, low_stock_threshold?}` | → `201`, returns the item |
| PATCH | `/menu/{id}` | any of `{name, name_urdu, price, category, is_available, is_perishable}` | partial update |
| PATCH | `/menu/{id}/stock` | `{quantity_available}` (set) **or** `{delta}` (+/-), `low_stock_threshold?` | restock |
| DELETE | `/menu/{id}` | — | hard-deletes if no orders; else archives (`is_available=false`) — response `status` is `deleted` or `archived` |

Item shape (returned by create/update/stock):
```json
{ "id": 12, "name": "Chicken Tikka", "name_urdu": null, "price": 450.0, "category": "BBQ",
  "is_available": true, "is_perishable": true, "stock": 30, "low_stock_threshold": 5, "low_stock": false }
```
- Editing another restaurant's item → `404` (isolation).

## 10. Order lifecycle, blacklist & loyalty (BUILT)

### Order status board (Kanban)
- **`GET /orders?status=confirmed`** — filter the list by status.
- **`GET /orders/{id}`** — order detail **with line items** (name, qty, price), status, address, `failure_reason`, `delivered_at`.
- **`PATCH /orders/{id}/status`** — move the order forward. Body: `{ "status": "...", "failure_reason": "..." }`.
  - Statuses: `confirmed → preparing → out_for_delivery → delivered | failed`; any active state → `cancelled`.
  - Invalid jump → `409`. Unknown status → `422`.
  - `failed` **requires** `failure_reason` ∈ `wrong_address | customer_unreachable | customer_refused | restaurant_error | rider_error` (else `422`).
  - **On `delivered`:** the system stamps `delivered_at`, counts the success, may grant a loyalty reward, and **sends the WhatsApp feedback request** (feedback now happens after delivery, not at ordering).
- **UI:** a board with columns New / Preparing / Out for delivery / Delivered / Failed; each card advances via this endpoint. When marking Failed, show the reason dropdown.

### Blacklisting (customer monitoring)
Customer objects now include `successful_orders`, `failed_deliveries`, `is_blacklisted`, `loyalty_reward_pct`.
- 3 **customer-fault** failed deliveries (`wrong_address`/`unreachable`/`refused`) auto-blacklist the customer **for that restaurant**. Restaurant/rider-fault failures don't count.
- A blacklisted customer's WhatsApp orders are auto-refused.
- **Owner override:** `POST /customers/{id}/blacklist` (block) and `DELETE /customers/{id}/blacklist` (unblock + reset strikes).
- **UI:** show a red "Blacklisted" badge + strike count on the customer; a block/unblock toggle.

### Loyalty rewards
- Configurable per restaurant: `GET/PATCH /restaurant` with `loyalty_threshold` (default 5, `0` disables) and `loyalty_discount_pct` (default 10).
- Every `loyalty_threshold` **successful deliveries**, the customer earns a one-time discount (`loyalty_reward_pct`) applied automatically on their **next** order; the waiter congratulates them.
- **UI:** a loyalty settings panel; show a "🎉 reward available" chip on eligible customers.

## 11. Real-time order notifications (BUILT) ⭐

When a new order arrives (WhatsApp or dashboard), the owner should get an **instant** alert — sound + toast + the card appears on the board — with no refresh.

### Live stream — `GET /orders/stream?token=<JWT>` (Server-Sent Events)
Open it with the browser's `EventSource`. **Note:** EventSource can't send headers, so the JWT goes in the query string (`?token=...`), not the `Authorization` header.

```ts
const es = new EventSource(`${API}/orders/stream?token=${accessToken}`);
es.onmessage = (e) => {
  const event = JSON.parse(e.data);
  if (event.type === "new_order") {
    playSound();                 // 🔔
    toast(`New order #${event.order_id} — Rs.${event.total_amount}`);
    refreshOrderBoard();         // re-fetch or optimistically insert
  } else if (event.type === "order_updated") {
    updateCardOnBoard(event);    // status changed elsewhere
  }
};
es.onerror = () => { /* EventSource auto-reconnects; keep the poll fallback running */ };
```

Event payload:
```json
{ "type": "new_order", "order_id": 1259, "status": "confirmed",
  "customer_phone": "+92345...", "total_amount": 900.0, "delivery_address": null,
  "items_count": 1, "created_at": "..." }
```
- `type` is `new_order`, `order_updated`, **`chat_message`** (a live WhatsApp exchange: `{type, customer_phone, message, reply}` — append to the open Conversations view in real time), or **`feedback_alert`** (an unhappy customer: `{type, feedback_id, order_id, customer_phone, rating, sentiment, comment}` — show a red toast "⚠️ Unhappy customer" linking to the feedback page; the owner should call them). Lines starting with `:` are heartbeats (ignore them — `EventSource` does automatically).
- **Always keep the 15s poll of `GET /orders?status=confirmed` as a fallback** so nothing is missed if the stream blips. SSE = instant; polling = guaranteed.

### Owner WhatsApp alert (optional, for "dashboard is closed")
`PATCH /restaurant` with `{ "notification_phone": "+9230011122233" }`. If set **and** WhatsApp is connected, the owner also gets a WhatsApp message on every new order. Surface a "Notification number" field in restaurant settings.

## 12. Conversations page (BUILT) ⭐

The owner reads everything their AI waiter says. Chats are persisted forever (Redis is only the AI's 30-min working memory).

**Inbox** — `GET /conversations?limit=50&offset=0`
```json
{ "conversations": [
  { "customer_phone": "+92321...", "customer_name": "Bilal", "message_count": 12,
    "last_message_at": "...", "last_message": "Order confirm ho gaya...", "last_direction": "out" }
], "total": 3, "limit": 50, "offset": 0 }
```
WhatsApp-style list: name/phone, last line preview, relative time. Sorted by most recent.

**Transcript** — `GET /conversations/{phone}` (URL-encode the `+` → `/conversations/%2B92321...`)
```json
{ "customer_phone": "+92321...", "customer_name": "Bilal",
  "messages": [ { "id": 1, "direction": "in", "content": "salam", "created_at": "..." },
                { "id": 2, "direction": "out", "content": "Wa alaikum salam!", "created_at": "..." } ],
  "total": 12, "limit": 200, "offset": 0 }
```
Render as chat bubbles: `direction: "in"` = customer (left), `"out"` = AI waiter (right). Paginated, chronological. Live updates: append `chat_message` SSE events (§11) when the open conversation matches. Unknown phone → `404`. Note: transcripts can contain Urdu script — RTL-friendly bubbles.

## 13. Still to be added

- **Chat log persistence** — conversations live in Redis with a 30-min TTL; no history endpoint yet. For a "live chat logs" screen I'd persist messages to Postgres first — flag it and I'll build it.

---

*Questions on any field or shape? The live Swagger UI at `/docs` is the source of truth, and I'm one message away.*
