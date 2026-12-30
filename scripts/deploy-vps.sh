#!/usr/bin/env bash
# Deploys the checked-out main revision on the production VPS.
# Invoked by CI/CD Stage 6 after fast-forwarding main and verifying the commit SHA.
set -euo pipefail
cd "$(dirname "$0")/.."

commit_sha="${1:-$(git rev-parse HEAD)}"
compose() { docker compose -f docker-compose.prod.yml "$@"; }

# Keep the running version and its data, so scripts/rollback.sh can restore both.
running=$(docker inspect -f '{{.Image}}' circle-prod-backend 2>/dev/null || true)
if [ -n "$running" ]; then
  docker tag "$running" circle-backend:previous
fi

./scripts/backup-database.sh < /dev/null
compose up -d --build --wait --wait-timeout 180 --no-deps backend coturn < /dev/null
compose exec -T backend curl -fsS http://127.0.0.1:4000/api/v1/health/live < /dev/null
compose exec -T backend curl -fsS http://127.0.0.1:4000/api/v1/health < /dev/null
compose ps backend coturn < /dev/null
printf 'Deployment completed for %s at %s\n' "$commit_sha" "$(date -u +%FT%TZ)"
