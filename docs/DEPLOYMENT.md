# AgentDine — Production Deployment Runbook

From zero to a live HTTPS API a real restaurant can run on. Total hands-on time: ~30 minutes.

## 0. What you need
- A **VPS**: 2 vCPU / 4 GB RAM (DigitalOcean $12–18/mo, or Hetzner CX22 ~€4/mo). Ubuntu 22.04/24.04.
- A **domain** (e.g. `agentdine.pk`). You'll use a subdomain like `api.agentdine.pk` for the backend.

## 1. Point DNS at the VPS
At your domain registrar, create an **A record**:
```
api.agentdine.pk  →  <VPS public IP>
```
(Later, Suleman's dashboard gets `app.agentdine.pk` wherever it's hosted.)

## 2. Prepare the VPS (once)
SSH in as root and run:
```bash
# Docker (official convenience script)
curl -fsSL https://get.docker.com | sh

# Firewall: SSH + web only
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# Get the code
git clone https://github.com/Hassnain2003/agentdine.git /root/agentdine
cd /root/agentdine
```

## 3. Configure production secrets
```bash
cp .env.prod.example .env
nano .env
```
Fill **every** value. Generators:
```bash
openssl rand -hex 32   # JWT_SECRET_KEY
openssl rand -hex 16   # POSTGRES_PASSWORD
```
> The app **refuses to boot** in production with the dev JWT secret, a default DB password, or a missing `WHATSAPP_APP_SECRET` — that's intentional.

## 4. First launch
```bash
./deploy/deploy.sh
```
That builds the image, starts Postgres/Redis/Caddy, runs migrations, and health-checks. Caddy fetches the HTTPS certificate automatically (DNS must already point here).

Then seed + create your founder account:
```bash
docker compose -f docker-compose.prod.yml --env-file .env exec api python -m backend.seed
docker compose -f docker-compose.prod.yml --env-file .env exec api python -m backend.create_admin founder@agentdine.pk 'StrongPassword'
```
(Skip `seed_history` in production — that's demo data.)

**Verify:** `https://api.agentdine.pk/health` → `{"status":"ok"}`, and `/docs` shows Swagger.

## 5. Point Meta at production
In the Meta console (see `docs/META_SETUP.md`): webhook **Callback URL** = `https://api.agentdine.pk/webhook`, verify token = your `WHATSAPP_VERIFY_TOKEN`, subscribe to **messages**. Send a WhatsApp message to the connected number → the AI should answer.

## 6. Updating (every release)
```bash
cd /root/agentdine && ./deploy/deploy.sh
```
Pulls, rebuilds, migrates, restarts, health-checks. Nothing else to remember.

## 7. Backups
Nightly DB dump (keeps 14):
```bash
crontab -e
# add:
0 3 * * * /root/agentdine/deploy/backup.sh >> /var/log/agentdine-backup.log 2>&1
```
Restore drill:
```bash
gunzip -c backups/agentdine-<stamp>.sql.gz | \
  docker compose -f docker-compose.prod.yml --env-file .env exec -T db psql -U admin agentdine
```

## 8. Logs & debugging
```bash
docker compose -f docker-compose.prod.yml logs -f api      # app logs
docker compose -f docker-compose.prod.yml logs -f caddy    # TLS/proxy
curl http://127.0.0.1:8000/health                          # API direct (host-only)
docker compose -f docker-compose.prod.yml ps               # container status
```

## Notes
- **SSE behind Caddy** is pre-configured (`flush_interval -1`) — live order notifications work through the proxy.
- **Groq**: use a paid tier in production; the free 100k tokens/day cap will die mid-lunch-rush.
- **CORS**: when Suleman's dashboard goes live, set its origin in `DASHBOARD_ORIGINS` and redeploy.
- Scale-up path: bigger droplet → more uvicorn workers (Dockerfile CMD) → managed Postgres. Not needed before dozens of restaurants.
