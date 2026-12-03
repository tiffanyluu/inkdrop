#!/bin/bash
set -euo pipefail
cd ~/inkdrop/backend
source ../.env
export  DATABASE_URL="postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:5432/$POSTGRES_DB?sslmode=disable"
dbmate --no-dump-schema up
cd ..
docker compose up -d --build
docker image prune -f