# CIRCLE — Site & Mobile App Map & Feature Coverage

> **Living document:** Tracks all Web pages (including integrated Admin) and Mobile screens, features, and test coverage status.
> **Legend:** ✅ Tested | ⚠️ Partial | ❌ Not tested | 🚧 WIP

---

## 🌐 Web Application (`apps/web`)

### 1. 🏠 Landing & Auth (`/`, `/login`, `/register`)
**Route:** `src/app/(auth)/`
**Description:** Public entry points, authentication, onboarding.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Landing Hero | Introduction to Circle platform | `/` | 🚧 WIP |
| User Registration | Email + Password + Profile setup | `/register` | ✅ Implemented |
| Email OTP Verification | 6-digit PIN input + activation flow | `/verify-otp` | ✅ Implemented |
| User Login | JWT Access + Refresh Token issuance | `/login` | ✅ Implemented |
| Sign in with Google | Account creation, linking, and member sessions | `/login` | ⚠️ Automated backend coverage |
| Password Recovery Request | Send OTP to reset password | `/forgot-password` | ✅ Implemented |
| Password Reset Form | 6-digit OTP verification + new password | `/reset-password` | ✅ Implemented |

### 2. 👥 Circles & Channels (inside the workspace)
**Route:** `src/app/(workspace)/chat/`
**Description:** The current `/chat` page selects the active (or first joined) Circle and channel, then renders `ChannelChatView`.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Circle Group Chat | Select a Circle channel and use group messaging | `/chat` | 🚧 WIP |
| Circle Overview, Voice/Video Room, and Settings | No dedicated App Router page is present in the current `src/app/**/page.tsx` inventory; embedded entry points require separate verification | Not a standalone route | ⚠️ Partial |

### 3. 💬 Circle Group Chat (`/chat`)
**Route:** `src/app/(workspace)/chat/`
**Description:** Group conversations scoped to Circles. CIRCLE has no 1-to-1 messaging or standalone friend graph.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Circle Chat Workspace | Real-time group messaging, attachments, and Circle-scoped channels | `/chat` | 🚧 WIP |
| Voice Messages | Record, preview, and play voice messages with in-bubble waveform playback | `/chat` | ⚠️ Partial |
| Video Attachments | Pick, preview, and play video attachments inline in chat | `/chat` | ⚠️ Partial |

### 4. 🛡️ Integrated Admin Dashboard (`/admin`)
**Route:** `src/app/admin/`
**Description:** Web-only management workspace using shared sign-in at `/login`, a dedicated Admin session, and server-enforced global `ADMIN` access.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Overview | Account, Circle, report, and message metrics with a seven-day traffic chart | `/admin/dashboard` | ✅ Local API and Brave QA |
| User Management | Search users, inspect memberships and status history, suspend or restore accounts | `/admin/users`, `/admin/users/:id` | ✅ Local API, Socket.IO, and Brave QA |
| Circle Directory | Search Circle names and handles and see membership counts | `/admin/circles` | ✅ Local API and Brave QA |
| Community Safety | Claim and decide cases, see selected evidence and audit records | `/admin/moderation` | ✅ PostgreSQL API and Brave route QA |
| Support & Feedback | Filter, reply to, and resolve member requests | `/admin/support` | ✅ PostgreSQL API and Brave interaction QA |
| Circle Growth | Date and source filters, engagement cohorts and signup links | `/admin/growth` | ✅ PostgreSQL API and Brave route QA |
| Member Support | Submit requests, view replies, and see submitted reports | `/support` and System Settings → Help | ✅ Web Brave and API QA |

---

## 📱 Mobile Application (`apps/mobile`)

### User-Facing Web Route Parity Inventory
**Scope:** All current non-admin App Router pages in `apps/web/src/app/`. Mobile destinations below are native entry points; workspace tools open inside the selected Circle.

| Web Route | Mobile Screen / Native Destination | Parity Status |
|---|---|---|
| `/` | `app/index.tsx` → login when signed out; Overview tab when signed in | Native landing exception: signed-in mobile users stay on Overview; web redirects to `/chat` |
| `/login` | `app/(auth)/login` | 🚧 WIP |
| `/register` | `app/(auth)/register` | 🚧 WIP |
| `/verify-otp` | `app/(auth)/verify-otp` | 🚧 WIP |
| `/forgot-password` | `app/(auth)/forgot-password` | 🚧 WIP |
| `/reset-password` | `app/(auth)/reset-password` | 🚧 WIP |
| `/chat` | `app/(tabs)/messages`, then Circle group chat in `app/circle/[id]` | 🚧 WIP |
| `/albums` | Circle workspace → `MobileAlbumsView` | 🚧 WIP |
| `/moments` | Circle workspace → `MomentsView` / `MomentHistoryView` | 🚧 WIP |
| `/planning` | Circle workspace → `MobilePlanningView` | 🚧 WIP |
| `/polls` | Circle workspace → `MobilePollView` | 🚧 WIP |
| `/location` | Circle workspace → `MobileLocationView` | 🚧 WIP |
| `/calendar` | Circle workspace → `MobileCalendarView` | 🚧 WIP |
| `/wheel` | Circle workspace → `MobileLiveWheelOverlay` | 🚧 WIP |
| `/anonymous` | Circle workspace → `MobileAnonymousView` | 🚧 WIP |
| `/support` | `app/support.tsx` | 🚧 WIP |
| `/admin/**` | No mobile destination | Intentional web-only exception |

> Validation: Mobile TypeScript and iOS/Android Expo exports pass. Native interaction and visual parity still require device or emulator QA; neither is available in the current environment.

### 1. 🔐 Mobile Auth & Onboarding
**Screen Path:** `app/(auth)/`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Mobile Sign In | Password and Google Sign-In, biometric unlock, and SecureStore sessions | `app/(auth)/login` | ⚠️ Partial |
| Sign in with Google | System browser OAuth and account linking | `app/(auth)/login` | ⚠️ Automated backend coverage |
| Mobile Register | Mobile registration with avatar upload | `app/(auth)/register` | 🚧 WIP |
| Email OTP Verification | Verify registration with a 6-digit code | `app/(auth)/verify-otp` | 🚧 WIP |
| Password Recovery Request | Request a password-reset code | `app/(auth)/forgot-password` | 🚧 WIP |
| Password Reset | Verify code and set a new password | `app/(auth)/reset-password` | 🚧 WIP |

### 2. 📑 Main Tabs Navigation
**Screen Path:** `app/(tabs)/`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Overview | Joined Circles plus active calls, polls, live wheels, and upcoming events aggregated across every Circle; event cards show their Circle avatar | `app/(tabs)/index` | ⚠️ Partial |
| Notifications | Full-page inbox opened from the Overview bell | `app/notifications` | ⚠️ Partial |
| Circle Chat Navigation | Open Circle Home from Overview; switch Circles from the shared header picker; open Circle Settings from the Circle name | `app/circle/[id]` | ⚠️ Partial |
| Circle Workspace | Home-first workspace with a calendar-style header and swipe order Home → Moments → Chat → Tools; shared Circle picker; Chat actions live in its three-dot menu | `app/circle/[id]` | ⚠️ Partial |
| Circles Tab | Joined circles drawer and discover list | `app/(tabs)/circles` | 🚧 WIP |
| Messages Tab | Circle group chat list and channel previews | `app/(tabs)/messages` | 🚧 WIP |
| Profile Tab | User profile, preferences, settings | `app/(tabs)/profile` | 🚧 WIP |
| Member Support | Submit requests, view replies, and review submitted reports | `app/support` | 🚧 WIP |
| Voice Messages | Record and play voice messages inside the Circle group chat | `app/circle/[id]` | ⚠️ Partial |

### 3. 📞 Realtime Calling Stage
**Screen Path:** `app/circle/[id]`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Mobile WebRTC Call | Circle audio/video, incoming call links, local media controls, and remote video | `src/components/call/MobileCallOverlay.tsx` | ⚠️ Partial |
