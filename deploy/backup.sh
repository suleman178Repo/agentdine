#!/usr/bin/env bash
# AgentDine — nightly database backup (keeps the newest 14 dumps).
# Cron (on the VPS):  0 3 * * *  /root/agentdine/deploy/backup.sh >> /var/log/agentdine-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p backups
STAMP=$(date +%F-%H%M)
OUT="backups/agentdine-${STAMP}.sql.gz"

docker compose -f docker-compose.prod.yml --env-file .env \
    exec -T db pg_dump -U admin agentdine | gzip > "$OUT"

# Keep only the 14 most recent backups.
ls -t backups/agentdine-*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm --

echo "$(date -Is) backup written: $OUT ($(du -h "$OUT" | cut -f1))"
