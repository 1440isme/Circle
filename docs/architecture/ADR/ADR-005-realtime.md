# ADR-005: Socket.IO + WebRTC Hybrid Realtime Communication

- **Status:** Accepted
- **Recorded:** 2026-12-26 (retrospective). The decision was made earlier. This record was written from the code, the design documents and the index entry that already existed.
- **Verified against:** commit `e3602e52`

## Context

Messages must be stored before they are shown as sent. Calls need low-latency audio and video for small groups.

## Decision

- Clients create messages over HTTP. After the write succeeds, the server emits `chat:message` to the channel room through Socket.IO.
- Redis backs the Socket.IO adapter.
- Calls exchange signaling through Socket.IO. Media flows between peers over WebRTC, with STUN and an optional TURN relay (`coturn`, Compose profile `turn`).

## Alternatives

- **All writes over sockets.** One transport, with weaker request semantics and harder retry handling.
- **An SFU media server.** Scales to larger calls, with server cost and operations beyond the scope of small groups.

## Consequences

- Default Socket.IO delivery does not replay events missed while disconnected. Clients rejoin the room and reload history.
- Mesh calls grow in bandwidth with each participant. Only two-party calls have been verified.
- Calls behind strict NAT need TURN to be configured in production.
