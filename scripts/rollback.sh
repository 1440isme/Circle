#!/usr/bin/env bash
# Returns the API to the image that ran before the last deployment.
#
# Usage, from the repository root on the server:
#   ./scripts/rollback.sh                         Previous version, current data
#   ./scripts/rollback.sh backups/<file>.dump     Previous version and the data of that backup.
#                                                 Everything written after the backup is lost.
set -euo pipefail
cd "$(dirname "$0")/.."

dump="${1:-}"
compose() { docker compose -f docker-compose.prod.yml "$@"; }

docker image inspect circle-backend:previous > /dev/null || { echo "There is no circle-backend:previous image." >&2; exit 1; }
if [ -n "$dump" ]; then
  test -s "$dump" || { echo "Backup $dump does not exist." >&2; exit 1; }
  compose exec -T postgres pg_restore --list < "$dump" > /dev/null
fi

started=$(date +%s)
if [ -n "$dump" ]; then
  compose stop backend
  # Restore next to the current data and swap the names, so a failed restore changes nothing.
  compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d postgres \
    -c "DROP DATABASE IF EXISTS circle_restore" -c "CREATE DATABASE circle_restore"'
  compose exec -T postgres sh -c 'pg_restore --no-owner --exit-on-error -U "$POSTGRES_USER" -d circle_restore' < "$dump"
  compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d postgres \
    -c "ALTER DATABASE \"$POSTGRES_DB\" RENAME TO circle_replaced_'"$started"'" \
    -c "ALTER DATABASE circle_restore RENAME TO \"$POSTGRES_DB\""'
  # Cached lists and sessions describe the data that was just replaced.
  compose exec -T redis redis-cli flushall > /dev/null
  echo "The replaced data is kept in the database circle_replaced_$started."
fi

docker tag circle-backend:previous circle-backend:latest
compose up -d --no-build --wait --wait-timeout 180 --no-deps backend
compose exec -T backend curl -fsS http://127.0.0.1:4000/api/v1/health
echo
echo "Rolled back to $(docker inspect -f '{{.Image}}' circle-prod-backend) in $(($(date +%s) - started)) s"
