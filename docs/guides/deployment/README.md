# Production Deployment Guide

Guide for deploying CIRCLE using Docker and the Traefik reverse proxy.

---

## 1. Infrastructure Topology

- **Host Server:** Ubuntu 22.04 LTS (VPS / Cloud VM).
- **Reverse Proxy & SSL:** Traefik container managing Let's Encrypt certificates automatically.
- **Database:** PostgreSQL 16, self-hosted as a Docker service (see `docker-compose.prod.yml`).
- **Cache & Pub/Sub:** Redis 7, self-hosted as a Docker service.
- **Media Storage & Delivery:** ImageKit (images and signed delivery) and Cloudinary (video).

---

## 2. Deployment Steps

```bash
# 1. Clone repository on server
git clone https://github.com/1440isme/Circle.git /opt/circle
cd /opt/circle

# 2. Configure production environment
cp .env.example .env
nano .env

# 3. Build and launch containers
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy
docker compose -f docker-compose.prod.yml up -d
```

`TURN_AUTH_SECRET` is required, see [WebRTC setup](../webrtc-setup.md) for it and for the ports to open.

---

## 3. Health Checks

| Endpoint | Returns 503 when | Used by |
|---|---|---|
| `/api/v1/health` | The database or Redis is down | Uptime monitor, deployment |
| `/api/v1/health/live` | Never, it only shows that the process answers | Container health check |

## 4. Backup and Rollback

Stage 6 of the pipeline saves the database to `backups/` (five newest copies) and keeps the running image as `circle-backend:previous` before it starts a new version.

```bash
./scripts/rollback.sh                       # Previous version, current data
./scripts/rollback.sh backups/<file>.dump   # Previous version and the data of that backup
```

The second form loses everything written after the backup. The replaced database stays under the name `circle_replaced_<time>` until someone removes it. Results of the rehearsal: [rollback-rehearsal.md](../../evidence/cicd/rollback-rehearsal.md).
