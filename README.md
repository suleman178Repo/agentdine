# AgentDine

An Autonomous Multi-Agent System for Restaurant Sales and Inventory Operations.

## Team
- Mohammad Hassnain Abbas (01-135231-050) - Backend and API
- Suleman Tariq (01-135231-086) - Frontend and Dashboard

## Supervisor
Dr. Saad Mustafa - Bahria University

## Tech Stack
- Backend: FastAPI + Python 3.12
- AI Agents: LangGraph + Llama 3 via Groq
- Database: PostgreSQL 16
- Cache: Redis 7
- Frontend: Next.js 14 + TailwindCSS
- WhatsApp: Meta Cloud API

## Local Setup
1. Clone the repo
2. Copy .env.example to .env and fill in your keys
3. Run docker-compose up -d
4. python3 -m venv .venv
5. source .venv/bin/activate
6. pip install -r requirements.txt
7. uvicorn backend.main:app --reload

## WhatsApp Go-Live Docs
- Checklist: `docs/whatsapp-go-live-checklist.md`
- Smoke test script: `docs/whatsapp-smoke-test.sh`
