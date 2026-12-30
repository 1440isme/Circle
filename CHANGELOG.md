# Changelog

All notable changes to the **CIRCLE** platform will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.2.0] — 2026-12-30

Feature and reliability release introducing 12-member WebRTC mesh calls with shared engine parity, minimized floating call windows and PiP, full-screen/edge-to-edge video layouts, TURN relay by default, CI/CD automated VPS backup/rollback deployment, CI browser E2E coverage, and closure of open technical debt.

### Added
- **12-Member Shared Call Engine & Minimized Calls (PR #305 / Issue #304):** Moved WebRTC mesh signaling, adaptive send quality, and stage layout calculations into `packages/shared/src/calls` for Web and Mobile parity; raised `MAX_MESH_PARTICIPANTS` to 12; added draggable minimized call windows, Web Document Picture-in-Picture pop-out, and Android/iOS system Picture-in-Picture; added 15-second reconnect grace, single-device call takeover, and anonymized call quality logging.
- **Automated Backup, Rollback & Health Probes (PR #305 / Issue #304):** Enabled self-hosted `coturn` TURN relay by default in `docker-compose.prod.yml`; added `GET /api/v1/health/live` (and 503 readiness status on `/api/v1/health` when PostgreSQL or Redis is unreachable); added `scripts/backup-database.sh` and `scripts/rollback.sh` wired into CI/CD Stage 6.
- **CI Acceptance & Browser E2E Stage (PR #298, PR #305 / Issues #297, #304):** Added CI Stage 3b running 66 API acceptance checks plus sharded Chromium Desktop and Pixel 7 Playwright E2E suites (including 8-member mesh calls, minimized/PiP calls, TURN relay-only calls, and session-end verification).

### Changed
- **Video Call Stage Layout & Controls (PR #305 / Issue #304):** Updated 2-party video calls to full-screen remote video with a floating self-view and tap-to-hide controls, and updated 3+ member calls to fill the stage edge to edge across Web and Mobile.
- **Camera Zoom, Dual PiP & Chat Upload UX (PR #293 / Issue #292):** Refined Apple-native camera zoom, Dual PiP UX, and Messenger-style chat attachment upload flows; deduplicated optimistic message upserts.
- **Dependency & Codebase Cleanup (PR #305 / Issue #304):** Removed the unused `GET /circles/friends/selectable` endpoint, 15 unused dependencies, 873 unused locale keys, and dead code; configured unlimited Redis reconnect retries.
- **Final Thesis Report & Verified Evidence (PR #300, PR #302 / Issues #299, #301):** Published the final thesis report, updated ADRs (`ADR-004`, `ADR-005`), closed open technical debt items (`TD-03`, `TD-07`–`TD-14`), and aligned submission evidence.

### Fixed
- **Auth & Session Handling (PR #295, PR #298, PR #305 / Issues #294, #297, #304):** Accepted sessions issued after credential changes, closed WebSocket connections and cleared unsent messages on sign-out, prevented duplicate read receipts and notifications, and cleared dependency advisories (`plist`, `css-select` 7.0.0).
- **Web & Mobile Layout, Calendar RSVP & Build Fixes (PR #291, PR #296, PR #298, PR #302, PR #307 / Issues #297, #301):** Copied backend workspace `node_modules` in `apps/backend/Dockerfile` and targeted `backend` + `coturn` in Stage 6, fixed EAS Android APK prebuild/Kotlin patches and WebRTC R8 rules, kept the mobile drawer open on Circle refresh, kept web tool headers clear of the floating toolbar, and fixed realtime Calendar RSVP sync and label parity between Chat embeds and Calendar detail views across Web and Mobile.

---

## [1.1.2] — 2026-12-20

Patch release covering production invite links, session revocation hardening, ETag caching, numeric unread badges, Web/Mobile PiP and dual-camera refinements, VAPID Web Push PWA, Calendar/Live Wheel fixes, and cross-platform UX parity.

### Added
- **VAPID Web Push PWA & Unread Badges (PR #283, PR #286 / Issues #282, #285):** Added VAPID Web Push subscription with auth-store logout revocation, `CircleMember.lastReadChatAt` / `lastViewedMomentsAt` tracking, `POST /api/v1/circles/:id/mark-seen` (`ZodValidationPipe`), and numeric unread badges on Web & Mobile.
- **Production Invite Links & Domain Verification (PR #286 / Issue #285):** Added `OptionalJwtAuthGuard`, SSR Open Graph metadata on `/join/[code]`, dynamic `.well-known/apple-app-site-association` & `assetlinks.json` routes reading runtime env vars, `ACTIVE`/`PENDING`/`isFull` states, redirect preservation across auth pages, and mobile `app/join/index.tsx` / `[code].tsx`.
- **Web Pop-out Calls & Native Mobile PiP Module (PR #286 / Issue #285):** Added Web Document Picture-in-Picture call pop-out window (with `window.open` fallback), `expo-audio` call routing, custom `expo-native-pip` native module (iOS/Android), and `scripts/verify-live-quality.mjs`.

### Changed
- **Performance, Caching & Notification Hygiene (PR #286 / Issue #285):** Enabled `EtagInterceptor` (`304 Not Modified`, stripping volatile top-level `timestamp`) across 13 GET endpoints in `circle-tools.controller.ts`, raised React Query default `staleTime` to 5 minutes, and excluded `CHAT_MESSAGE`/`MOMENT_NEW` from the system Notification Center.
- **Mobile & Web UX Standardization (PR #284, PR #286):** Removed deprecated circle `@handle`, added `CircleMember.muteCalls` & `showTypingIndicator`, unified compact bottom sheets (`MobileCompactSheetModal`, `MobilePortalModalHost`), removed redundant empty search prompts, enlarged Album-matched Moments pill bar, restricted chat search to `TEXT` messages, and replaced `Sparkles`/thin `DollarSign` icons with contextual icons.

### Fixed
- **Security & Session Revocation (PR #286 / Issue #285):** Fixed `JwtStrategy.validate()` to check Redis `session:revocation:<sessionId>` outside `try/catch` using a shared `jwtid` between access and refresh tokens.
- **Calendar, Live Wheel & Media (PR #284, PR #286):** Preserved `masterReminderTime` across recurring occurrences, fixed 0-minute reminders, bumped calendar cards on RSVP updates, enforced Live Wheel permissions & `'shared'` stage cards, added video first-frame thumbnails in Moments & Albums, isolated Moments PiP taps, and guarded `targetMomentId` auto-scroll.
- **Android EAS Build & Native Dual Camera (PR #286 / Issue #285):** Added missing `group`/`version` in `expo-app-attestation/android/build.gradle`, updated Play Integrity `1.4.0` calls (`PrepareIntegrityTokenRequest` / `prepareIntegrityToken`), and patched native iOS dual-camera wide-angle/zoom handling (`scripts/patch-expo-dual-camera.mjs`).
- **Circle Theme Chat Card Parity (PR #290 / Issue #289):** Synchronized incoming Call Summary, Voice, File, Calendar, Poll, Location, and Planning chat cards with active Circle theme tokens across Web and Mobile.

---

## [1.1.1] — 2026-12-15

System-wide refactoring, `CircleToolsService` modularization, SonarCloud quality hardening, iOS 26 Liquid Glass navigation, and camera flash stability release.

### Changed
- **System-Wide Audit & `CircleToolsService` Modularization (PR #279 / Issue #278):** Split `CircleToolsService` into 9 focused domain services under `apps/backend/src/modules/circle-tools/services/` while preserving `CircleToolsService` as a thin facade; fixed Circle invite link routing in `Sidebar.tsx`, guarded modal backdrop `onKeyDown` handlers, consolidated Rule 9 dialogs (`<ConfirmModal>`, `<ActionChoiceModal>`, `MobileCenterPopupModal`), replaced `window.alert`/`window.confirm`, and resolved `react-hooks/exhaustive-deps` warnings.
- **Native iOS 26 Liquid Glass Navigation & Parity Polish (PR #268, PR #276):** Adopted native iOS 26 Liquid Glass pill bars for Home and Moments, and polished Web/Mobile parity, Live Wheel synchronization, planning UX, and contrast.
- **SonarCloud Quality & Documentation (PR #270, PR #272, PR #274, PR #275):** Integrated SonarCloud code analysis workflow, eliminated code smells and duplication, boosted unit test coverage above quality gates, and synced dossier and HCMUTE deliverables.

### Fixed
- **Production Boot & Mobile Dependencies (PR #266, PR #267):** Added `react-native-worklets` peer dependency for Reanimated 4, fixed Dockerfile `postinstall` script copying, resolved `ModerationModule` circular DI, and added `v1.1.0` changelog.
- **Mobile Camera Flash & Torch Stability (PR #279 / Issue #278):** Fixed back-camera video torch re-arming (`isTorchArmed`), disabled flash logic in front-camera video mode, restored front-camera photo screen flash, and preserved `captureMode` / `flashMode` / `cameraZoom` on retake.

---

## [1.1.0] — 2026-12-08

Production performance overhaul, security & session hardening, brand refresh, and cross-platform Web/Mobile parity release.

### Added
- **Production Performance & Infrastructure (PR #233 / Issues #215–#232):** Socket.IO Redis adapter, home BFF aggregation, `pg_trgm` search indexes, Moments feed ready index, Web & Mobile chat virtualization, lazy-loaded modals, native RNGH/Reanimated/PagerView workspace pager, Redis `noeviction` memory limits, Traefik response compression, and optional self-hosted `coturn` TURN profile for WebRTC calls.
- **Group Calendar Upgrade (PR #213 / Issue #214):** 3 event types, recurring occurrence RSVP, ongoing event actions, creator/owner permissions, and 7-day schedule parity.
- **Auth & Security Hardening (PR #241, #256, #260):** Immediate session revocation on admin role/status changes with JWT DB backstop, password setup for Google accounts with OTP step-up, `WEB_LOGIN_PROXY_SECRET` client IP verification, Web `ADMIN` badge, consent checkbox parity, and server-verified mobile app attestation (Play Integrity / iOS App Attest).
- **Media & Moments Parity (PR #259, #262):** 50 MB video uploads, mobile album upload parity, and dual-camera / video recording stabilization.
- **Tools, Polls, Planning & Theme Parity (PR #253–#258):** Activity log newest-first ordering, poll deadline picker & voter avatars, planning column types & reordering, unified Web/Mobile theme tokens with WCAG AA contrast gate, mobile jump-to-message fetch-around, and wheel realtime parity.

### Changed
- **Brand Refresh (PR #243, #263):** Updated product slogan/tagline, replaced CIRCLE logo artwork, and fixed React #185 on circle theme updates.
- **Build & Documentation (PR #208, #210, #212, #235):** Self-hosted Inter font via `next/font/local`, product-facing README rewrite, production documentation sync, and retirement of legacy `apps/api` alias.

### Fixed
- **Production Docker & NestJS Boot:** Copied root `postinstall` Expo patch scripts into backend and web Dockerfiles so `npm ci` succeeds in container builds, and wrapped `ChatModule` / `ChatGateway` in `forwardRef()` inside `ModerationModule` / `ModerationService` to prevent circular DI startup failure in production.

---

## [1.0.0] — 2026-12-06

First production release: CIRCLE is deployed to production and built for iOS.

### Added
- **Moments:** daily photo and video moments with dual-camera capture, per-Circle history and streaks, a Quick Moment composer that can post to several Circles at once, and a stability pipeline for capture and publishing (per-file upload receipts, idempotent publish).
- **Circle Home:** a realtime group dashboard — pinned messages, upcoming events, open polls, live locations, today's planning sheets, and the newest moments and anonymous notes, all updating live.
- **Group Chat:** voice messages with in-bubble waveform playback on web and mobile; video attachments with inline playback; rich in-chat embeds for polls, events, moments, planning sheets, and the lucky wheel; a per-action activity log for shared plans.
- **Planning:** recurring events with scoped RSVP (this occurrence / future occurrences / whole series); polls with changeable votes and a 7-day default deadline; shared planning sheets with full change history.
- **Albums & Media Hub:** every photo, video, file, and link shared in a Circle, organized in one searchable place.
- **Live Location:** opt-in live location sharing with meeting points and a Mapbox preview on Circle Home.
- **Words Unsaid:** anonymous notes with reactions and pagination; any Circle member can remove a note in their own Circle, with a confirmation step.
- **Admin Console:** moderation workflows, audit logs, and operations upgrades.
- **Production Deployment:** containerized stack (Docker + Traefik) and a native iOS build.

### Changed
- **Media storage & delivery** moved to ImageKit (images and signed delivery) and Cloudinary (video), with original-file passthrough for voice and video playback.
- **Map previews** moved from OpenStreetMap tiles to Mapbox, with an OpenStreetMap fallback when no Mapbox token is configured.
- **Avatars** unified across web and mobile: one circular Avatar component per platform backed by a single shared initials/URL algorithm.
- **Post-login entry flow:** users who belong to at least one Circle land in their first Circle's chat; users without a Circle land on Home; the logo always navigates Home.

---

## [0.1.0-beta.1] — 2026-10-03

### 🌟 Added
- **Monorepo & Multi-Platform Architecture:**
  - Modular Monolith backend powered by NestJS, Prisma ORM, PostgreSQL, and Redis.
  - Web Application & Integrated Admin Portal powered by Next.js 14 App Router and TailwindCSS.
  - Cross-platform Mobile Application powered by React Native and Expo Router.
  - Shared packages (`@circle/types`, `@circle/shared`, `@circle/config`) for single-source-of-truth contracts, DTOs, and bilingual i18n dictionaries.
- **Authentication, Security & Identity (Module 2):**
  - Dual-Token JWT rotation with bcrypt password hashing and Role Guards.
  - 6-digit OTP verification via SMTP delivery and Local Terminal Stream Mailer fallback.
  - Complete User Profile management (View, Avatar Direct Picker, Bio 0/300 counter, and Date of Birth).
- **Circle Core & Governance (Module 3):**
  - Circle creation with custom handle, avatar, description, and custom member capacity presets.
  - Shareable Invite Codes & Deep Links.
  - Role-based governance (Owner, Member), Member kicking, and safe Ownership Transfer.
  - **Private Circle Join Approval Flow:** Stricter privacy gating where joining private circles requires Owner approval.
  - Modern center-overlay modal dialogs for high-risk actions (Leave, Kick, Transfer).
  - Custom Violation Reporting with dynamic open-text reason input.
- **Realtime Group Chat & Messaging (Module 4):**
  - Circle-only channel architecture (Text and Voice channels).
  - Realtime messaging, reply threads, and emoji reactions via Socket.IO Gateway.
  - Message pinning and unpinning with pinned messages modal browser.
  - Typing indicators broadcasting across active channel members.
- **Moments & Group Feed Widget (Module 5):**
  - Circle-based privacy controls for Moments feed.
  - **Moment Camera Realtime on Mobile:** 60fps viewfinder, 0.5x wide / 1x standard zoom toggle, Dual View PiP (front/rear simultaneous capture), tap-to-swap views, and instant reactions.
- **Cloudflare R2 Media Storage Infrastructure:**
  - AWS SigV4 HMAC-SHA256 Presigned PUT URL generator for direct client-to-cloud uploads.
  - Local Media Fallback mode (`/api/v1/storage/raw/:key` & In-Memory/Stream buffer) for zero-dependency offline local development.
- **Realtime Presence Indicators:**
  - Socket.IO gateway connection tracking and automated `presence:user-status` broadcasting.
  - Responsive Presence Rail with breathing green online status indicators and live online member counts.

### ⚡ Performance & Resource Hygiene
- **Client-Side Image Optimization:** In-browser Canvas resizing (1920px max for chat/moments, 512px for avatars) with WebP compression (`quality: 0.82`), achieving 75%–95% file size reduction.
- **EXIF & GPS Metadata Stripping:** 100% of sensitive device and location metadata stripped client-side prior to network transmission.
- **RAM & Memory Optimization:** Lightweight `URL.createObjectURL` preview management with automated `URL.revokeObjectURL` cleanup on unmount/cancel.
- **Lazy Upload on Submit:** Chat attachments and avatars remain strictly local until the user explicitly confirms submission, eliminating orphaned files and wasted cloud storage.
- **Clean Database Enforcement:** Strict Zod validator refinements prohibiting raw `data:;base64` or `blob:` strings from entering PostgreSQL.

### 🧪 Testing & CI/CD
- 100% passing Unit Test suites for Auth, Circles, Moments, Storage SigV4, and Chat Gateway.
- Playwright E2E test specs for core user workflows (`tests/e2e/core-flow.spec.ts`).
- Markdown reference integrity verification script (`scripts/check-agent-map.sh`).
- Automated AI Usage Logging (`docs/ai-usage/log.md`) adhering to Rubric Level 5 criteria.

---

## [Unreleased]

### 🌟 Added & Refined (Moments & Camera Pipeline)
- **Physical Hardware 0.5x Ultra Wide Lens Switching:** Direct integration with `selectedLens` ('Back Ultra Wide Camera' vs 'Back Camera') on iOS/Android, replacing CSS scaling.
- **Natural Selfie Zoom Calibration:** 0.04 natural portrait framing for standard 1x and full 23mm sensor (zoom 0) for wide selfies without flicker.
- **Hybrid Real Dual Camera Capture:**
  - Concurrent native MultiCam live streams (`expo-dual-camera`) on Development Build.
  - 100% real sequential dual sensor shot fallback on Expo Go (zero avatar/placeholder fallbacks).
- **Persistent Local Media Storage:** Local file storage on disk (`apps/backend/uploads/`) with in-memory caching for zero data loss across development server restarts.
- **Dynamic LAN IP Mapping:** Mobile client automatic URL translation (`resolveMobileMediaUrl`) bridging local development server to physical smartphones over Wi-Fi.

### 🚀 Planned for Next Iterations
- **Module 6 (WebRTC Realtime Group Calling):** Coturn STUN/TURN integration, Signaling Gateway, and group video/audio grid stage.
- **Module 7.1 (Group Utility Tools):** Shared HD Album, Group Calendar & Reminders, Decision Wheel, and Anonymous Confessions ("Điều muốn nói").
- **Module 7.2 (Realtime Group Tools):** Collaborative Planning Sheet, Live Location Map (Mapbox), and Realtime Group Polls.
- **Module 8 & 9:** Multi-platform Push Notifications (Expo/FCM) and Admin Moderation Queue.

