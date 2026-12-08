<p align="center">
  <img src="apps/web/public/circle-logo.png" alt="CIRCLE logo" width="120" />
</p>

<h1 align="center">CIRCLE</h1>

<p align="center">
  <strong>Your people. Your moments. One CIRCLE.</strong><br />
  The group-first social app — chat, moments, plans, and memories, all inside the groups that matter to you.
</p>

<p align="center">
  <a href="https://github.com/1440isme/Circle/actions/workflows/ci-cd.yml"><img src="https://github.com/1440isme/Circle/actions/workflows/ci-cd.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white" alt="NestJS" />
  <img src="https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

<p align="center">
  <a href="#getting-started">Getting Started</a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

## What is CIRCLE?

Most social apps are built around a feed. CIRCLE is built around your **groups**.

A CIRCLE is a private space for a group of people — your family, your close friends, your class, your team. Everything happens inside it: the group chat, the daily moments, the events you plan together, the photos you share, even the things nobody dares to say out loud. There is no public timeline, no follower counts, and no one-to-one DMs pulling people out of the group. If it is not about the group, it does not belong in CIRCLE.

CIRCLE runs on **web, iOS, and Android** from a single codebase, in **English and Vietnamese**, with full light and dark themes.

<!-- Screenshots: drop real captures here once available, e.g.
<p align="center">
  <img src="docs/assets/screenshot-home.png" width="260" />
  <img src="docs/assets/screenshot-chat.png" width="260" />
  <img src="docs/assets/screenshot-web.png" width="520" />
</p>
-->

## Why CIRCLE?

- **Group-first, not feed-first.** Every feature exists because a group activity needs it — and lives only inside that group.
- **One space, zero app-switching.** Chat, calendar, polls, albums, and live location sit side by side in the same Circle, so plans stop dying across five different apps.
- **Private by design.** Circles are invite-only. There is no public profile discovery and no standalone friend graph — people join your life by joining your Circle.
- **Made for real groups.** Recurring events with scoped RSVPs, polls that close on a deadline, planning sheets the whole group edits together — the unglamorous tools groups actually run on.

## Features

### Circles & Membership
- Create a Circle in seconds and invite people straight into it with a link or code — no friend requests, no waiting.
- Owner / Admin / Member roles inside each Circle, with member management and per-Circle settings.
- One-tap Circle switcher across web and mobile; returning users land right where their groups are.

### Group Chat
- Realtime messaging over Socket.IO: text, photos, videos, and files, with replies, reactions, edits, pins, and full-text search.
- **Voice messages** with in-bubble waveform playback on web and mobile.
- Rich embeds for everything the group creates — polls, events, moments, planning sheets, and the lucky wheel render and work directly inside the chat.
- A per-action activity log on shared plans, so every vote and edit is accounted for.

### Moments
- Daily photo and video moments captured for your Circle — including dual-camera shots — with streaks that keep the group coming back.
- Moment history and streaks are tracked per Circle, and a Quick Moment composer can post to several Circles at once.

### Circle Home
- A live group dashboard the moment you open a Circle: pinned messages, upcoming events, open polls, live locations, today's planning sheets, and the newest moments and anonymous notes — all updating in realtime.

### Plan Together
- **Events & Calendar** — one-off and recurring events with RSVP, including scoped responses for a single occurrence, future occurrences, or the whole series.
- **Polls** — single or multiple choice, optional anonymity, changeable votes until the poll closes, and a sensible 7-day default deadline.
- **Planning sheets** — shared tables the group edits together, with a complete change history.
- **Albums & Media Hub** — every photo, video, file, and link the group has shared, organized and searchable in one place.
- **Lucky Wheel** — spin-to-decide, live in chat, for the group's eternal "where do we eat?" debates.

### Live Location
- Opt-in live location sharing inside the Circle, with meeting points and a live Mapbox preview on the Circle home.

### Words Unsaid
- An anonymous note board for the things that are hard to say face to face. Senders are never exposed — reactions show who reacted, never who wrote.

### Calls
- Group voice and video calls over WebRTC, launched straight from the Circle.

### Platform & Admin
- Web app with an integrated **Admin console** — user and content moderation, audit logs, and platform operations.
- Push notifications, biometric lock, and secure on-device storage on mobile.
- Interface in English and Vietnamese; system, light, and dark themes; design-token-driven UI with zero hardcoded colors.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Mobile | React Native 0.88 · Expo SDK 58 · Expo Router · react-native-webrtc |
| Web | Next.js 14 · React 18 · Tailwind CSS · TanStack Query |
| Backend | NestJS 10 · Prisma 5 · PostgreSQL 16 · Redis 7 |
| Realtime | Socket.IO 4 · WebRTC (mesh) |
| Media | ImageKit (images & delivery) · Cloudinary (video) |
| Maps | Mapbox |
| Infrastructure | Docker · Traefik · Cloudflare |
| Language | TypeScript end to end · shared packages for types, UI logic, and i18n |

## Architecture

CIRCLE is a TypeScript monorepo with a modular-monolith backend: one deployable API with strict module boundaries (accounts, circles, chat, moments, circle tools, calls, storage, admin), a shared realtime gateway, and two clients that consume the same API and shared packages.

```mermaid
flowchart TB
    subgraph Clients
        WEB["Web · Next.js"]
        MOB["Mobile · Expo / React Native"]
    end
    EDGE["Cloudflare Edge"]
    PROXY["Traefik Reverse Proxy"]
    API["Backend · NestJS Modular Monolith"]
    PG[("PostgreSQL 16")]
    RD[("Redis 7 · Pub/Sub & Cache")]
    MEDIA["ImageKit · Cloudinary"]
    MAPS["Mapbox"]

    WEB --> EDGE
    MOB --> EDGE
    EDGE --> PROXY
    PROXY --> API
    API --> PG
    API --> RD
    API --> MEDIA
    Clients -. maps .-> MAPS
```

Realtime chat, presence, and live dashboard updates flow over Socket.IO with Redis as the pub/sub backbone; voice and video media travel peer-to-peer over WebRTC with the backend as the signaling channel.

## Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **Docker** (for PostgreSQL and Redis, or run them locally)
- For mobile: the **Expo Go** app for development, or an EAS dev build for final testing

### Setup

```bash
# 1. Clone the repository
git clone https://github.com/1440isme/Circle.git
cd Circle

# 2. Install dependencies (npm workspaces)
npm install

# 3. Configure the environment
cp .env.example .env
# Fill in database, Redis, JWT, and media provider values.

# 4. Start PostgreSQL and Redis
npm run docker:up

# 5. Generate the Prisma client and apply migrations
npm run prisma:generate --workspace=@circle/backend
npm run prisma:migrate --workspace=@circle/backend
```

### Run

```bash
npm run dev:backend   # API on http://localhost:4000
npm run dev:web       # Web on http://localhost:3000 (Admin at /admin)
npm run dev:mobile    # Expo dev server — scan the QR code with Expo Go
```

## Deployment

Production runs as a containerized stack behind Traefik with TLS termination at the edge:

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The web app, API, PostgreSQL, and Redis are deployed as services on a private network; media is served through CDN-backed providers, so the stack stays small enough to run on a single host.

## Project Structure

```text
circle/
├── apps/
│   ├── backend/     # NestJS API — modular monolith, Prisma, Socket.IO gateway
│   ├── web/         # Next.js web app with integrated Admin console (/admin)
│   └── mobile/      # Expo / React Native app for iOS and Android
├── packages/
│   ├── shared/      # Shared business logic, theme tokens, i18n (EN/VI)
│   ├── types/       # Shared TypeScript types and API contracts
│   └── config/      # Shared configuration
├── docs/            # Architecture notes, capability catalog, guides
├── scripts/         # Repository integrity, secrets, and AI-log checks
└── tests/           # Cross-cutting test suites
```

## Testing

- **Unit & integration** — Jest across the backend, web, and shared packages, including realtime and storage suites that run against real PostgreSQL.
- **End-to-end** — Playwright (see `playwright.config.ts`).
- **Repository gates** — every change must pass the agent-map, secrets, and AI-usage-log checks in `scripts/`, enforced in CI.

```bash
npm test --workspace=@circle/backend
```

## Roadmap

- Public launch on the App Store and Google Play
- Richer moment formats and group memory timelines
- More languages beyond English and Vietnamese
- Continued hardening of the admin and moderation toolkit

## Contributing

Contributions are welcome — start with [CONTRIBUTING.md](CONTRIBUTING.md). In short: branch from `develop` using the `<type>/<issue-id>-<slug>` convention, use Conventional Commits, and open a pull request for peer review. Every PR is reviewed by a second engineer before it can merge.

Security issues: please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## License

© 2026 CIRCLE. All rights reserved.

---

<p align="center">
  Built with care for the groups that make life worth sharing.
</p>
