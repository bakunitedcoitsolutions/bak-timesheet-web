#!/bin/bash
# Copy the app data (the "public" schema) from the PRODUCTION database into the
# DEV database. Both run as Coolify containers on the same VPS.
#
#   npm run db:sync-dev   -> asks you to type DEV, then replaces DEV's public schema
#
# Safety:
#   - Production is only READ (pg_dump). Nothing is ever written to it.
#   - Before doing anything, the script checks each container's Coolify resource
#     name, so a renamed or swapped container makes it stop instead of writing to
#     the wrong database.
#   - The dump is written to a file on the VPS first. DEV is only touched after the
#     dump finished, so a failed dump leaves DEV unchanged.
#
# Not copied: Supabase auth/storage schemas and the files in Supabase Storage
# (bucket "employees"), so employee documents won't open in DEV.
# Database passwords are taken from each container's own POSTGRES_PASSWORD.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# Reuse the VPS host from connect-vps.sh so it is defined in one place.
VPS_HOST="${VPS_HOST:-$(sed -n 's/^VPS_HOST="\(.*\)"/\1/p' "$SCRIPT_DIR/connect-vps.sh")}"

PROD_DB="supabase-db-rs2kv928lff8zouacnsxpttk"
PROD_NAME="supabase-bak-timesheet"
DEV_DB="supabase-db-g124uag73ag8jf2ngcyc86bs"
DEV_NAME="dev-supabase-bak-timesheet"

if [ -z "$VPS_HOST" ]; then
  echo "❌ Could not read VPS_HOST from connect-vps.sh"
  exit 1
fi
if [ "$PROD_DB" = "$DEV_DB" ]; then
  echo "❌ PROD_DB and DEV_DB are the same container. Aborting."
  exit 1
fi

resource_name() {
  ssh -n -o ConnectTimeout=15 "$VPS_HOST" \
    "docker inspect -f '{{index .Config.Labels \"coolify.resourceName\"}}' '$1' 2>/dev/null" || true
}

echo "Checking containers on the VPS..."
ACTUAL_PROD_NAME="$(resource_name "$PROD_DB")"
ACTUAL_DEV_NAME="$(resource_name "$DEV_DB")"
if [ "$ACTUAL_PROD_NAME" != "$PROD_NAME" ] || [ "$ACTUAL_DEV_NAME" != "$DEV_NAME" ]; then
  echo "❌ Containers don't match what this script expects:"
  echo "   $PROD_DB is '$ACTUAL_PROD_NAME' (expected '$PROD_NAME')"
  echo "   $DEV_DB is '$ACTUAL_DEV_NAME' (expected '$DEV_NAME')"
  echo "   Nothing was changed."
  exit 1
fi

echo ""
echo "This will REPLACE all app data in the DEV database with a copy of PRODUCTION."
echo "   from (read only): $PROD_NAME"
echo "   to (overwritten): $DEV_NAME"
echo "   Anything entered only in DEV will be lost."
read -r -p "   Type DEV to continue: " CONFIRM
if [ "$CONFIRM" != "DEV" ]; then
  echo "Aborted. Nothing was changed."
  exit 1
fi

echo ""
echo "Syncing (usually takes a minute or two)..."

# Everything below runs on the VPS. $PROD_DB / $DEV_DB are filled in here;
# \$ variables are evaluated on the VPS or inside the containers.
ssh -o ConnectTimeout=15 "$VPS_HOST" bash -s <<EOF
set -euo pipefail
DUMP="\$(mktemp /tmp/bak-prod-public-XXXXXX.dump)"
chmod 600 "\$DUMP"
trap 'rm -f "\$DUMP"' EXIT

echo "1/4 Dumping production (read only)..."
docker exec "$PROD_DB" sh -c 'PGPASSWORD=\$POSTGRES_PASSWORD pg_dump -h 127.0.0.1 -U postgres -d postgres -n public -Fc --no-owner' > "\$DUMP"
if [ ! -s "\$DUMP" ]; then
  echo "❌ Dump is empty. DEV was not changed."
  exit 1
fi
echo "    dump size: \$(du -h "\$DUMP" | cut -f1)"

echo "2/4 Clearing DEV public schema..."
docker exec -i "$DEV_DB" sh -c 'PGPASSWORD=\$POSTGRES_PASSWORD psql -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -q' <<'SQL'
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
 WHERE datname = 'postgres' AND pid <> pg_backend_pid() AND backend_type = 'client backend'
   AND usename NOT IN ('supabase_admin');
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SQL

echo "3/4 Restoring into DEV..."
# "schema public already exists" is expected and harmless; other errors are shown.
docker exec -i "$DEV_DB" sh -c 'PGPASSWORD=\$POSTGRES_PASSWORD pg_restore -h 127.0.0.1 -U postgres -d postgres --no-owner' < "\$DUMP" 2>&1 \
  | grep -v 'schema "public" already exists' | grep -v 'errors ignored on restore' | grep -iE 'error' || true

echo "4/4 Checking row counts (production vs DEV)..."
count_rows() {
  docker exec -i "\$1" sh -c 'PGPASSWORD=\$POSTGRES_PASSWORD psql -h 127.0.0.1 -U postgres -d postgres -At' <<'SQL'
SELECT (SELECT count(*) FROM public."Timesheet") || ' timesheets, '
    || (SELECT count(*) FROM public."Employee") || ' employees, '
    || (SELECT count(*) FROM public._prisma_migrations) || ' migrations';
SQL
}
echo "    production: \$(count_rows "$PROD_DB")"
echo "    dev:        \$(count_rows "$DEV_DB")"
EOF

echo ""
echo "✅ DEV now matches PRODUCTION (app data)."
echo "   If the DEV app shows old dropdown data, clear its Redis cache or wait for the 1-day cache to expire."
