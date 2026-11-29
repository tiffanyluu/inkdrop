#!/bin/bash
set -euo pipefail

cd ~/inkdrop
mkdir -p ~/backups

docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > ~/backups/inkdrop-$(date +%F).sql.gz
find ~/backups -name "*.sql.gz" -mtime +7 -delete

rclone copy ~/backups r2:inkdrop-backups --include "*.sql.gz"