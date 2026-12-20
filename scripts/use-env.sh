#!/bin/bash
# Switch the local app between the DEV and PRODUCTION databases by copying
# .env.dev or .env.prod to .env (Next.js and Prisma both read .env).
#
#   npm run env:dev    -> .env = .env.dev   (then: npm run connect:dev)
#   npm run env:prod   -> .env = .env.prod  (asks you to type SA; then: npm run connect)
#
# Restart `npm run dev` after switching: NEXT_PUBLIC_* values are read at start-up.

set -euo pipefail
cd "$(dirname "$0")/.."

TARGET="${1:-}"
case "$TARGET" in
  dev | prod) ;;
  *)
    echo "Usage: ./scripts/use-env.sh dev|prod"
    exit 1
    ;;
esac

SRC=".env.$TARGET"
if [ ! -f "$SRC" ]; then
  echo "❌ $SRC not found."
  exit 1
fi

if [ "$TARGET" = "prod" ]; then
  echo "🔴 This points your local app at the PRODUCTION database (live payroll data)."
  read -r -p "   Type SA to continue: " CONFIRM
  if [ "$CONFIRM" != "SA" ]; then
    echo "Aborted. .env was not changed."
    exit 1
  fi
fi

cp "$SRC" .env
chmod 600 .env

if [ "$TARGET" = "prod" ]; then
  echo "🔴 .env now uses PRODUCTION. Tunnel: npm run connect. Restart npm run dev."
else
  echo "🟢 .env now uses DEV. Tunnel: npm run connect:dev. Restart npm run dev."
fi
