#!/usr/bin/env bash
# Saves the production database to backups/ on the server and keeps the five newest copies.
# Usage, from the repository root on the server: ./scripts/backup-database.sh
set -euo pipefail
cd "$(dirname "$0")/.."

compose() { docker compose -f docker-compose.prod.yml "$@"; }

if [ -z "$(compose ps -q --status running postgres)" ]; then
  echo "PostgreSQL is not running, so there is nothing to back up." >&2
  exit 1
fi

mkdir -p backups
chmod 700 backups
file="backups/circle-$(date -u +%Y%m%dT%H%M%SZ).dump"
compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' < /dev/null > "$file.partial"
# A truncated archive must never replace a good one.
compose exec -T postgres pg_restore --list < "$file.partial" > /dev/null
mv "$file.partial" "$file"
find backups -maxdepth 1 -name 'circle-*.dump' | sort -r | tail -n +6 | while read -r old; do rm -- "$old"; done
echo "Saved $file"
