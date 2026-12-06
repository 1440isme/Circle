# Identity & Access Capabilities

Capabilities related to user registration, authentication, token lifecycle, profile management, and role-based access control (RBAC).

---

## Capabilities in this Cluster

| ID | Title | Actor | Status |
|---|---|---|---|
| `CAP-AUTH-01` | User Registration & Verification | Guest | Planned |
| `CAP-AUTH-02` | Credential Login & Token Rotation | User | Planned |
| `CAP-AUTH-03` | Session Invalidation & Logout | User | Planned |
| `CAP-AUTH-04` | Google Sign-In | Guest | Implemented |

---

## CAP-AUTH-01 — User Registration & Verification

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Guest | Web (`/register`) / Mobile (`app/(auth)/register`) | ✅ Yes (Email, Name) | 🚧 WIP |

### Description
As a new user, I can register an account with email and password so that I can join circles and communicate with peers.

### Acceptance Criteria
- When a guest submits valid credentials, the system creates a new user record with hashed password (bcrypt) and generates an activation token.
- When an email is already registered, an explicit validation error is returned without exposing user enumeration timing flaws.

### API Contract
- `POST /api/v1/auth/register` (Public) → `201 Created` `{ id, email, username }`

### Security
- Passwords hashed with bcrypt (cost 12).
- Rate limit: 5 registration requests per IP per hour.

---

## CAP-AUTH-04 — Google Sign-In

| Actor | Where | Personal Data | E2E Coverage |
|---|---|---|---|
| Guest | Web (`/login`) and native Mobile (`app/(auth)/login`) | Yes (Google subject, email and name) | Backend unit coverage and a Brave flow with mocked OAuth |

### Description
Sign in with a Google account using the system browser on mobile and a top-level redirect on web.

### Acceptance Criteria
- A first-time user with a Google-managed email receives an activated member account and a standard CIRCLE session.
- An existing member verifies their CIRCLE password once to link the Google account. Subsequent sign-ins use the linked Google subject.
- A Google-created member can add a password through the existing email recovery flow.

### API Contract
- `GET /api/v1/auth/google/status` reports whether the feature is configured for web. The `platform=mobile` query checks the HTTPS callback for a physical device.
- `POST /api/v1/auth/google/start` accepts the platform and returns the authorization URL and a client proof.
- `GET /api/v1/auth/google/callback` accepts Google's authorization response and redirects to CIRCLE.
- `POST /api/v1/auth/google/finish` accepts the proof and optional CIRCLE password and returns a session or prompts for the password.

### Quality Control
Follow the [Google Sign-In setup](../getting-started/local-development.md#enable-google-sign-in), then exercise first-time sign-in, account linking, and returning sign-in on both platforms.

### Security
Google's ID token is validated for issuer, audience, expiry and nonce. The authorization code uses PKCE. A valid result is tied to a client-held proof and consumed once. Admin, suspended and deleted accounts are ineligible.

### Data Processing & Retention
CIRCLE keeps the Google subject with the member account. The OAuth attempt and its result expire in Redis after ten minutes. Google access and ID tokens are discarded after validation.
