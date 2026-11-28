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

### 2. 👥 Circles & Channels (`/circle/:id`)
**Route:** `src/app/(circle)/circle/[id]/`
**Description:** Circle space with channel hierarchies, member lists, and role management.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Circle Overview | Feed, pinned posts, announcements | `/circle/:id` | 🚧 WIP |
| Text Channel | Real-time group chat per channel | `/circle/:id/channel/:channelId` | 🚧 WIP |
| Voice/Video Room | WebRTC group audio/video stage | `/circle/:id/room/:roomId` | 🚧 WIP |
| Circle Settings | Roles, permissions, invites, ban list | `/circle/:id/settings` | 🚧 WIP |

### 3. 💬 Direct Messaging (`/messages`)
**Route:** `src/app/(chat)/messages/`
**Description:** 1-on-1 private conversations and direct audio/video calling.

| Feature | Description | Web Route | Test Status |
|---|---|---|---|
| Conversation List | Recent conversations and unread badges | `/messages` | 🚧 WIP |
| 1-on-1 Chat Stage | Real-time messaging, attachments | `/messages/:userId` | 🚧 WIP |
| Direct P2P Call | WebRTC audio/video call stage | `/messages/:userId/call` | 🚧 WIP |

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

### 1. 🔐 Mobile Auth & Onboarding
**Screen Path:** `app/(auth)/`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Mobile Sign In | Biometric / SecureStore token login | `app/(auth)/login` | 🚧 WIP |
| Sign in with Google | System browser OAuth and account linking | `app/(auth)/login` | ⚠️ Automated backend coverage |
| Mobile Register | Mobile registration with avatar upload | `app/(auth)/register` | 🚧 WIP |

### 2. 📑 Main Tabs Navigation
**Screen Path:** `app/(tabs)/`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Feed Tab | Global and circle activity feed | `app/(tabs)/index` | 🚧 WIP |
| Circles Tab | Joined circles drawer and discover list | `app/(tabs)/circles` | 🚧 WIP |
| Messages Tab | Direct chat list with unread counters | `app/(tabs)/messages` | 🚧 WIP |
| Profile Tab | User profile, preferences, settings | `app/(tabs)/profile` | 🚧 WIP |

### 3. 📞 Realtime Calling Stage
**Screen Path:** `app/call/`

| Feature | Description | Mobile Screen | Test Status |
|---|---|---|---|
| Mobile WebRTC Call | Native camera/mic WebRTC stage | `app/call/[id]` | 🚧 WIP |
