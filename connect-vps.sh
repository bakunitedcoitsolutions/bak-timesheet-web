#!/bin/bash
# SSH tunnel to the PRODUCTION Postgres (5432) and Redis (6379) containers on the VPS.
#
#   npm run connect   -> asks you to type "PRODUCTION", then opens the tunnel
#
# ⚠️ While this tunnel is open, anything you run locally (npm run dev, prisma studio,
#    migrations, seeds, scripts) reads and WRITES live payroll data.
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

# Coolify project "baktimesheet" (production)
DB_CONTAINER="supabase-db-rs2kv928lff8zouacnsxpttk"   # supabase-bak-timesheet
REDIS_CONTAINER="pghbgmtj7e7vfr1dxf0tg4mp"            # redis-bak-timesheet (used by bak-timesheet-web)

# Look up the current IP of a container on the coolify network.
resolve_ip() {
  ssh -o ConnectTimeout=15 "$VPS_HOST" \
    "docker inspect -f '{{with index .NetworkSettings.Networks \"$DOCKER_NETWORK\"}}{{.IPAddress}}{{end}}' '$1' 2>/dev/null" || true
}

echo "🔴 WARNING: you are about to tunnel to the PRODUCTION database and Redis."
echo "   Anything you run locally (npm run dev, prisma studio, migrations, seeds, scripts)"
echo "   will read and WRITE live payroll data."
read -r -p "   Type SA to continue: " CONFIRM
if [ "$CONFIRM" != "SA" ]; then
  echo "Aborted."
  exit 1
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

echo "🔴 Postgres $DB_CONTAINER ($DB_IP:5432) -> localhost:5432"
echo "🔴 Redis    $REDIS_CONTAINER ($REDIS_IP:6379) -> localhost:6379"
exec ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 \
  -L "6379:${REDIS_IP}:6379" -L "5432:${DB_IP}:5432" "$VPS_HOST"
