# ADR-003: Integrated Admin Dashboard in Next.js

- **Status:** Accepted
- **Recorded:** 2026-12-26 (retrospective). The decision was made earlier. This record was written from the code, the design documents and the index entry that already existed.
- **Verified against:** commit `e3602e52`

## Context

Administrators need dashboards, user and circle management, moderation, support and audit logs. The project constitution makes the portal web-only.

## Decision

Serve the portal from the same Next.js application under `/admin`. The backend enforces the system administrator role on every admin endpoint. The web route guard only controls navigation.

## Alternatives

- **A separate admin application.** Stronger isolation, with a second build, deployment and copy of shared components.

## Consequences

- Shared components, translations and types.
- Admin and user pages ship together.
- Circle ownership never grants system administration. Session revocation tests cover open admin sessions.
