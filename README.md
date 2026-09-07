# AgentDine

**An Autonomous Multi-Agent AI System for Restaurant Sales and Inventory Operations.**

AgentDine is a *headless* multi-agent system that automates digital order management for small and medium restaurants in Pakistan. Customers chat over WhatsApp in natural **Roman Urdu, English, or Urdu script**; a team of specialized AI agents takes the order, validates it against **live inventory**, saves it, and gives the owner **analytics, demand forecasting, and automated promotions** — no human order-taker required.

> Final Year Project — Bahria University. The backend/AI system is complete and running; the owner dashboard (Next.js) consumes the API documented in [`docs/DASHBOARD_SPEC.md`](docs/DASHBOARD_SPEC.md).

---

## The multi-agent architecture

Orchestrated with **LangGraph**. A single conversation flows through specialized agents:

```
Customer (WhatsApp)
      │
      ▼
Meta WhatsApp Cloud API ──► FastAPI gateway ──► Redis session store
                                   │
                                   ▼
                        LangGraph Orchestrator
                          (route_intent)
                        ┌──────────┴───────────┐
                        ▼                      ▼
                  Waiter Agent           Feedback Agent
               (LLM, orders,           (post-order ratings,
                upselling)              sentiment)
                        │
                        ▼
                  Kitchen Agent  ──► validates live stock, suggests alternatives
                        │
                        ▼
                  Persistence   ──► saves order, deducts inventory,
                        │            opens feedback window
                        ▼
                  PostgreSQL  ◄──  Manager Agent (analytics, Prophet forecasting)
```

### The agents

| Agent | Role | Powered by |
|---|---|---|
| **Waiter** | Customer conversation, order taking, customizations, upselling. Matches the customer's language/script exactly. | Llama 3.3 70B via Groq |
| **Kitchen** | Validates each order against live PostgreSQL inventory; suggests same-category alternatives when out of stock. | Pure SQL (deterministic) |
| **Manager** | Business intelligence: sales analytics, peak hours, top items, market-basket pairings, and **Prophet** demand forecasting → daily prep brief. | Facebook Prophet |
| **Feedback** | Captures a post-order rating + sentiment (rule-based, tri-lingual) and stores it. | Rule-based NLP |

---

## Features

- 🗣️ **Code-switched NLU** — understands mixed Roman Urdu + English + Urdu script, replies in the same script.
- 📦 **Live inventory sync** — never confirms an out-of-stock item; deducts stock atomically on order.
- 🔁 **Idempotent WhatsApp webhook** — HMAC-verified, Redis-deduplicated, safe under retries.
- ⏱️ **6-minute append window** — items added right after an order fold into the same order.
- ⭐ **Post-order feedback loop** — automatic rating request; ratings routed to the Feedback Agent, not mistaken for new orders.
- 🛒 **Upselling** — data-driven "frequently bought together" pairings + in-conversation add-on suggestions.
- 📊 **Analytics & forecasting** — revenue trends, peak hours, top sellers, Prophet demand forecasts, daily prep brief.
- 🌙 **End-of-day discounts** — auto-detects overstocked perishables and generates a WhatsApp clearance broadcast.

---

## Tech stack

- **Backend:** FastAPI (Python 3.12)
- **AI orchestration:** LangGraph
- **LLM:** Llama 3.3 70B via Groq
- **Database:** PostgreSQL 16 (SQLAlchemy + Alembic)
- **Cache / sessions:** Redis 7
- **Forecasting:** Facebook Prophet
- **Messaging:** Meta WhatsApp Cloud API
- **Dashboard (separate):** Next.js 14 + TailwindCSS

---

## Project structure

```
backend/
  agents/          waiter, kitchen, manager, feedback agents + LangGraph graph
  api/routes/      menu, orders, customers, webhook, analytics, promotions
  db/              SQLAlchemy models, schemas, session
  core/            settings
  seed.py          menu + inventory seed
  seed_history.py  90-day synthetic order history (for forecasting/demos)
  main.py          FastAPI app + CORS
alembic/           database migrations
docs/              DASHBOARD_SPEC.md, WhatsApp go-live docs
tests/             pytest suite (isolated test DB)
```

---

## Local setup

```bash
# 1. Clone and enter
git clone https://github.com/Hassnain2003/agentdine.git
cd agentdine

# 2. Configure environment
cp .env.example .env          # then fill in GROQ_API_KEY and WhatsApp keys

# 3. Start Postgres + Redis
docker-compose up -d

# 4. Python env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 5. Database
alembic upgrade head          # create/upgrade tables
python -m backend.seed        # menu + inventory
python -m backend.seed_history # synthetic order history (enables charts/forecasts)

# 6. Run the API
uvicorn backend.main:app --reload   # http://localhost:8000
```

Interactive API docs (Swagger): **http://localhost:8000/docs**
## Frontend
The Next.js owner/admin UI is in `dashboard/`.
`cd dashboard && npm install && npm run dev`
API default: `http://localhost:8000`.

---

## API overview

Full field-by-field reference for the dashboard is in [`docs/DASHBOARD_SPEC.md`](docs/DASHBOARD_SPEC.md).

| Area | Endpoints |
|---|---|
| **Chat** | `POST /chat`, `POST /webhook` (WhatsApp), `GET /webhook` (verify) |
| **Menu / Inventory** | `GET /menu`, `GET /analytics/low-stock` |
| **Orders** | `GET /orders`, `POST /orders` |
| **Customers** | `GET /customers`, `GET /customers/{id}` |
| **Analytics** | `GET /analytics/summary`, `/sales-timeseries`, `/top-items`, `/peak-hours`, `/prep-brief`, `/forecast/{id}`, `/pairings/{id}`, `/feedback` |
| **Promotions** | `GET /promotions/eod-discounts`, `POST /promotions/eod-broadcast` |

---

## Production deployment

The full stack (API + Postgres + Redis + automatic HTTPS via Caddy) ships as
`docker-compose.prod.yml` with a one-command deploy:

```bash
cp .env.prod.example .env   # fill in real secrets
./deploy/deploy.sh          # build, migrate, start, health-check
```

Step-by-step VPS runbook: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
Platform admin accounts: `python -m backend.create_admin <email> <password>`.

## Testing

```bash
pytest
```

Tests run against a **separate `agentdine_test` database** (auto-created) and Redis db 1, so running the suite never touches your development data. Requires the Docker services (`docker-compose up -d`) to be running.

---

## Team

- **Mohammad Hassnain Abbas** (01-135231-050) — Backend & AI agents
- **Suleman Tariq** (01-135231-086) — Frontend & Owner Dashboard

**Supervisor:** Dr. Saad Mustafa — Bahria University

---

## Project status

| Component | Status |
|---|---|
| Waiter Agent (multilingual ordering + upselling) | ✅ Complete |
| Kitchen Agent (live inventory validation) | ✅ Complete |
| Manager Agent (analytics + Prophet forecasting) | ✅ Complete |
| Feedback Agent (post-order surveys) | ✅ Complete |
| Promotions (end-of-day discounts) | ✅ Complete |
| WhatsApp integration | ✅ Complete |
| Analytics API + dashboard spec | ✅ Complete |
| Owner Dashboard (Next.js) | 🚧 In progress |

---

## WhatsApp go-live docs

- Checklist: [`docs/whatsapp-go-live-checklist.md`](docs/whatsapp-go-live-checklist.md)
- Smoke test script: [`docs/whatsapp-smoke-test.sh`](docs/whatsapp-smoke-test.sh)
