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
cp .env.example .env.production
nano .env.production

# 3. Build and launch containers
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy
docker compose -f docker-compose.prod.yml up -d
```
