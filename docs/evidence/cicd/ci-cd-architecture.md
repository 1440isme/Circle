# CI/CD Pipeline & VPS Traefik Production Architecture (`#24` — TC2.6)

## 1. Six-Stage GitHub Actions Pipeline

Defined in [.github/workflows/ci-cd.yml](../../../.github/workflows/ci-cd.yml):

1. **Stage 1 — Integrity & Secrets:** Runs `./scripts/check-agent-map.sh` and `./scripts/check-secrets.sh --all`.
2. **Stage 2 — Typecheck & Lint:** Builds `@circle/types` & `@circle/shared`, typechecks `apps/mobile`, and runs ESLint on `apps/web`.
3. **Stage 3 — Unit Tests & Coverage:** Runs shared tests and full backend Jest suite with HTML coverage artifact upload.
4. **Stage 4 — Production Build:** Compiles NestJS backend and Next.js production web bundle.
5. **Stage 5 — Security Audit:** Runs `npm audit --omit=dev` against production dependencies.
6. **Stage 6 — VPS Deployment (Traefik HTTPS):** On pushes to `main` (when `VPS_HOST`, `VPS_USER`, and `VPS_SSH_KEY` repository secrets are configured), deploys via SSH + `docker compose -f docker-compose.prod.yml up -d --build`.

## 2. Production Container & Traefik Reverse Proxy

Defined in [docker-compose.prod.yml](../../../docker-compose.prod.yml), [apps/backend/Dockerfile](../../../apps/backend/Dockerfile), and [apps/web/Dockerfile](../../../apps/web/Dockerfile):

- **Traefik v3.2** terminates TLS via Let's Encrypt ACME HTTP-01 challenge and redirects HTTP (80) → HTTPS (443).
- `https://${DOMAIN}` routes to Next.js Web (`3000`).
- `https://api.${DOMAIN}` routes to NestJS Backend (`4000`) with automatic Prisma migrations (`prisma migrate deploy`) on startup.
- PostgreSQL 16 and Redis 7 run on an isolated Docker bridge network with healthchecks and persistent volumes.
