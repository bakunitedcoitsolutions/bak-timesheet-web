#!/bin/bash
# SSH tunnel to the VPS Postgres (5432) and Redis (6379) containers for local development.
#
#   npm run connect          -> DEV database and Redis (default, safe)
#   npm run connect:prod     -> PRODUCTION (asks you to type "PRODUCTION" to confirm)
#
# Container IPs can change. To list containers with their IPs on the VPS:
#   docker ps -q | xargs docker inspect --format '{{printf "%-40s" .Name}} | {{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' | sed 's/^\///'

set -euo pipefail

VPS_HOST="root@45.88.189.43"

# Dev containers
DEV_REDIS="10.0.1.42:6379"
DEV_DB="10.0.1.79:5432"

# Production containers
PROD_REDIS="10.0.1.25:6379"
PROD_DB="10.0.2.4:5432"

TARGET="${1:-dev}"

case "$TARGET" in
  dev|--dev)
    echo "🟢 Connecting to DEV (Postgres -> localhost:5432, Redis -> localhost:6379)"
    exec ssh -N -L "6379:${DEV_REDIS}" -L "5432:${DEV_DB}" "$VPS_HOST"
    ;;
  prod|--prod)
    echo "🔴 WARNING: you are about to tunnel to the PRODUCTION database and Redis."
    echo "   Anything you run locally (npm run dev, prisma studio, migrations, seeds, scripts)"
    echo "   will read and WRITE live payroll data."
    read -r -p "   Type PRODUCTION to continue: " CONFIRM
    if [ "$CONFIRM" != "PRODUCTION" ]; then
      echo "Aborted."
      exit 1
    fi
    echo "🔴 Connecting to PRODUCTION (Postgres -> localhost:5432, Redis -> localhost:6379)"
    exec ssh -N -L "6379:${PROD_REDIS}" -L "5432:${PROD_DB}" "$VPS_HOST"
    ;;
  *)
    echo "Usage: $0 [dev|prod]   (default: dev)"
    exit 1
    ;;
esac
