#!/bin/bash
# SSH tunnel to the Postgres and Redis containers on the VPS.
#
#   npm run connect       -> PRODUCTION on localhost:5432 / 6379 (asks you to type "SA")
#   npm run connect:dev   -> DEV        on localhost:5433 / 6380 (no confirmation)
#
# DEV uses different local ports on purpose: .env.dev points at 5433/6380, .env.prod at
# 5432/6379, so a local app configured for DEV can never reach production by accident.
#
# ⚠️ While the PRODUCTION tunnel is open, anything you run locally with .env.prod active
#    (npm run dev, prisma studio, migrations, seeds, scripts) reads and WRITES live payroll data.
#
# Containers are referenced by their Coolify container NAME, which stays the same across
# restarts and redeploys. The current IP is looked up over SSH each time, because Docker
# assigns new IPs when containers restart.
#
# To list containers (name | image | Coolify project / environment / resource | IPs):
#   ssh root@45.88.189.43 "docker ps -q | xargs docker inspect --format '{{.Name}} | {{.Config.Image}} | {{index .Config.Labels \"coolify.projectName\"}} / {{index .Config.Labels \"coolify.environmentName\"}} / {{index .Config.Labels \"coolify.resourceName\"}} | {{range \$k,\$v := .NetworkSettings.Networks}}{{\$k}}={{\$v.IPAddress}} {{end}}'"

set -euo pipefail

VPS_HOST="root@45.88.189.43"
DOCKER_NETWORK="coolify"

TARGET="${1:-prod}"
case "$TARGET" in
  prod)
    # Coolify project "baktimesheet": the live app
    DB_CONTAINER="supabase-db-rs2kv928lff8zouacnsxpttk"   # supabase-bak-timesheet
    REDIS_CONTAINER="pghbgmtj7e7vfr1dxf0tg4mp"            # redis used by bak-timesheet-web
    LOCAL_DB_PORT=5432
    LOCAL_REDIS_PORT=6379
    ;;
  dev)
    # Coolify project "baktimesheet": dev copies (refresh data with npm run db:sync-dev)
    DB_CONTAINER="supabase-db-g124uag73ag8jf2ngcyc86bs"   # dev-supabase-bak-timesheet
    REDIS_CONTAINER="jooc6we7uvz3uhph80e5fysl"            # spare redis, not used by any deployed app
    LOCAL_DB_PORT=5433
    LOCAL_REDIS_PORT=6380
    ;;
  *)
    echo "Usage: ./scripts/connect-vps.sh [prod|dev]"
    exit 1
    ;;
esac

# Look up the current IP of a container on the coolify network.
resolve_ip() {
  ssh -n -o ConnectTimeout=15 "$VPS_HOST" \
    "docker inspect -f '{{with index .NetworkSettings.Networks \"$DOCKER_NETWORK\"}}{{.IPAddress}}{{end}}' '$1' 2>/dev/null" || true
}

if [ "$TARGET" = "prod" ]; then
  echo "🔴 WARNING: you are about to tunnel to the PRODUCTION database and Redis."
  echo "   Anything you run locally (npm run dev, prisma studio, migrations, seeds, scripts)"
  echo "   will read and WRITE live payroll data."
  read -r -p "   Type SA to continue: " CONFIRM
  if [ "$CONFIRM" != "SA" ]; then
    echo "Aborted."
    exit 1
  fi
  ICON="🔴"; LABEL="PRODUCTION"
else
  ICON="🟢"; LABEL="DEV"
fi

echo "🔎 Looking up current container IPs on the VPS..."
DB_IP="$(resolve_ip "$DB_CONTAINER")"
REDIS_IP="$(resolve_ip "$REDIS_CONTAINER")"

if [ -z "$DB_IP" ]; then
  echo "❌ Postgres container '$DB_CONTAINER' not found or not on the '$DOCKER_NETWORK' network."
  exit 1
fi
if [ -z "$REDIS_IP" ]; then
  echo "❌ Redis container '$REDIS_CONTAINER' not found or not on the '$DOCKER_NETWORK' network."
  exit 1
fi

echo "$ICON $LABEL Postgres $DB_CONTAINER ($DB_IP:5432) -> localhost:$LOCAL_DB_PORT"
echo "$ICON $LABEL Redis    $REDIS_CONTAINER ($REDIS_IP:6379) -> localhost:$LOCAL_REDIS_PORT"
exec ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \
  -L "${LOCAL_REDIS_PORT}:${REDIS_IP}:6379" -L "${LOCAL_DB_PORT}:${DB_IP}:5432" "$VPS_HOST"
