# WebRTC Setup & STUN/TURN Configuration

How audio and video calls connect in CIRCLE, and what the server needs.

---

## 1. How a call connects

Members connect to each other directly (mesh). Socket.IO carries the signaling. When a strict NAT or firewall blocks the direct route, media goes through the TURN relay.

Clients read the servers from `GET /api/v1/calls/ice-servers`. With `TURN_AUTH_SECRET`, the API issues credentials that expire after one hour.

## 2. Configuration

| Variable | Default in production | Purpose |
|---|---|---|
| `STUN_SERVER_URL` | `stun:stun.l.google.com:19302` | Finds the public address of a member |
| `TURN_SERVER_URL` | `turn:api.<DOMAIN>:3478` over UDP and TCP | Relay addresses, separated by commas |
| `TURN_AUTH_SECRET` | Required | Shared by the API and the relay. Create it with `openssl rand -hex 32` |
| `TURN_EXTERNAL_IP` | Detected at start | Public address of the server |
| `TURN_MIN_PORT`, `TURN_MAX_PORT` | `49152`, `50175` | Relay ports |
| `MAX_MESH_PARTICIPANTS` | `12` | Members in one call |

`docker-compose.prod.yml` starts the relay as the `coturn` service. Open 3478/udp, 3478/tcp and the relay ports (udp) in the server firewall and in the cloud security group.

## 3. Call size

Each member sends one copy of their media to every other member. The clients lower resolution, frame rate and bitrate as the call grows, so the upload stays below about 2 Mbps for 12 members. Larger calls need a media server (SFU), see [ADR-005](../architecture/ADR/ADR-005-realtime.md).

## 4. Checking the relay

- `tests/e2e/call-relay.spec.ts` completes a call with every direct route disabled. Setup: [LOCAL.md](../../tests/e2e/LOCAL.md).
- Clients report their routes after 10 seconds and then every minute. The API logs them without member names:

```text
Call quality <callSessionId>: peers=2 relayed=1 rttMs=40 lossPercent=0.5
```

```bash
docker compose -f docker-compose.prod.yml logs backend | grep "Call quality"
```
