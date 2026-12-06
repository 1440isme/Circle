# Realtime Signals Architecture

Socket.IO pub/sub, presence tracking, and WebRTC signaling architecture in CIRCLE.

---

## 1. Socket.IO Gateway & Redis Pub/Sub

- **Horizontal Scaling:** Uses `@socket.io/redis-adapter` backed by Upstash Redis.
- **Event Scoping:**
  - `circle:<id>`: Circle-wide member join/leave, role changes, and channel updates.
  - `channel:<id>`: Text chat streaming, typing indicators, read receipts.
  - `user:<id>`: Personal direct message notifications and private call invitations.

---

## 2. WebRTC Audio/Video Signaling

```text
Peer A (Caller)                 Socket.IO Server                Peer B (Callee)
      │                                │                               │
      ├─── rtc:call-user ─────────────►│─── rtc:incoming-call ────────►│
      │                                │                               │
      │◄── rtc:call-accepted ──────────│◄── rtc:accept-call ───────────┤
      │                                │                               │
      ├─── rtc:offer (SDP) ───────────►│─── rtc:offer ────────────────►│
      │                                │                               │
      │◄── rtc:answer (SDP) ───────────│◄── rtc:answer ────────────────┤
      │                                │                               │
      ├─── rtc:ice-candidate ─────────►│─── rtc:ice-candidate ────────►│
      │◄── rtc:ice-candidate ──────────│◄── rtc:ice-candidate ─────────┤
      │                                                                │
      ▼══════════════ Direct P2P Encrypted Media Stream ══════════════▼
```

## Media hub invalidation

`circle:media-hub-changed` is sent to the existing Circle room following recall, channel clearing for everyone, album deletion or photo removal. Its payload contains the Circle ID and the affected message, channel, album or photo ID. Clients remove the affected preview data and refresh the matching cache. The event carries no message content or media URLs.
