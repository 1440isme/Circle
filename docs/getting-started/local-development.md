# Local Development Setup

How to set up, configure, and run CIRCLE on your local workstation.

---

## Prerequisites

- **Node.js:** v20.x or higher (LTS)
- **Package Manager:** npm (or pnpm/yarn)
- **Docker & Docker Compose:** For running local PostgreSQL and Redis if not using cloud instances.
- **Expo Go / Android Studio / Xcode:** For mobile testing.

---

## 1. Clone & Environment Configuration

```bash
git clone <repo-url> circle
cd circle
cp .env.example .env
```

Review `.env` and configure your local PostgreSQL database URL, Redis URL, JWT secrets, and Cloudflare R2 credentials.

---

## 2. Install Dependencies

```bash
# Install root & workspace packages
npm install
```

---

## 3. Database Migration & Prisma Client

```bash
cd apps/backend
npx prisma generate
npx prisma migrate dev
```

---

## 4. Run Development Servers

In separate terminal tabs:

```bash
# Tab 1: Backend API (NestJS)
npm run start:dev --prefix apps/backend

# Tab 2: Web & Admin Platform (Next.js)
npm run dev --prefix apps/web

# Tab 3: Mobile Application (Expo)
npx expo start --prefix apps/mobile
```

---

## 5. Verify Setup

- API Swagger docs: `http://localhost:4000/api/docs`
- Web Application: `http://localhost:3000`
- Integrated Admin: `http://localhost:3000/admin`
- Agent Integrity Check: `./scripts/check-agent-map.sh`

## Enable Google Sign-In

1. Configure the Google Auth Platform consent screen and create a **Web application** OAuth client. Register the backend callback under **Authorized redirect URIs**. For local web testing, use `http://localhost:4000/api/v1/auth/google/callback`.
2. Set `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI` and `GOOGLE_OAUTH_WEB_ORIGIN` in the backend environment. Use the exact callback URI and the origin of the CIRCLE web app. The client secret belongs in the backend environment.
3. Apply the database migration, run Redis 7 as in the development Compose file and restart the API.
4. Open **Sign in with Google** on the CIRCLE login screen. Google-managed email addresses can create an activated account. Existing accounts link after confirming the current CIRCLE password on an email-verified CIRCLE account. New users with a third-party email first register and verify it through CIRCLE. Accounts created with Google can set a CIRCLE password through **Forgot password**.

### Test Google Sign-In on a Physical Phone

1. Keep the local web callback if web sign-in runs on the development computer. Make the callback route reachable through an HTTPS domain that forwards requests to the same CIRCLE backend and Redis instance. An HTTPS tunnel for the callback route can be used with a local API.
2. Register that exact HTTPS URL under **Authorized redirect URIs** in the same Google OAuth client. Set `GOOGLE_OAUTH_MOBILE_REDIRECT_URI` to that URL and restart the API. A backend already configured with an HTTPS web callback can reuse that callback by leaving the mobile setting empty.
3. Open CIRCLE in an Expo development build or installed app with the `circle` scheme. Rebuild an existing development client after adding `expo-web-browser`. Expo Go cannot receive this app's custom-scheme return.
4. The phone's configured CIRCLE API must be able to reach the same backend that receives the OAuth callback. The API may stay on the LAN during testing. The OAuth redirect must use the authorized HTTPS domain.

See [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) and [Expo WebBrowser](https://docs.expo.dev/versions/latest/sdk/webbrowser/).

## Active Local Infrastructure

- PostgreSQL and Redis use persistent Docker volumes. The backend uses `REDIS_URL` when configured and accepts `rediss://` for a managed TLS connection.
- `STORAGE_LOCAL_PATH` defaults to `apps/backend/uploads` when launched from the backend workspace. `STORAGE_LOCAL_CAPACITY_BYTES` defaults to 8 GB. The API enforces 8 MB per file and checks existing disk usage before accepting new uploads. Run a single backend writer for this local storage path.
- Email registration and recovery require real SMTP credentials in the backend environment. Unconfigured delivery returns an unavailable response and does not expose one-time codes in logs.
- The `lan-turn` Compose profile runs Coturn on the private IP in `TURN_LAN_IP`. Supply a shared `TURN_AUTH_SECRET` in the Compose and backend environment and set `TURN_SERVER_URL` to the same host. CIRCLE issues short-lived relay credentials. The LAN profile permits traffic between its relay endpoints and is suited to devices on the same local network.
- Run `docker compose --profile lan-turn up -d turn` after configuring the private IP and shared secret. A public deployment needs its own HTTPS and TURN network configuration.

## R2 Free-Tier Budget

Cloudflare R2 Standard includes 10 GB-month of storage, 1 million Class A operations and 10 million Class B operations per month. These allowances are shared across the account. Budget alerts send email while requests continue. Cloudflare does not provide an R2 spending limit.

For a deployment with a zero-cost requirement, leave the R2 subscription inactive unless usage-based billing is acceptable. To reduce the risk of overage before switching CIRCLE to R2:

- Use a private Standard bucket and scope the backend credentials to that bucket.
- Compress images on Web and Mobile, validate upload size on the server, and reserve capacity before starting an upload. Preserve the original content of documents and archives.
- Meter storage and Class A and B operations. Count requests at the server boundary, including upload retries and media range requests. Use cached copies and bounded retries to reduce reads.
- Start with ceilings of 8 GB of live objects including pending uploads, 800,000 Class A requests and 8 million Class B requests per billing period. Reduce those ceilings when other buckets consume the account allowance.
- Reject new uploads before reaching the storage or write ceiling. Pause media reads at the read ceiling. Text chat stays available. Preserve retained objects and messages.
- Verify that the backend rejects requests above the limits and that Cloudflare usage stays within the account allowance before the switchover.

CIRCLE enforces the local storage ceiling. The R2 operation ceilings and private download authorization remain requirements for any future R2 switchover.

See [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [Cloudflare spending controls](https://developers.cloudflare.com/billing/manage/spend-management/) and [budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/).

## Transactional email with Brevo Free

Use `smtp-relay.brevo.com` on port `587` in the backend environment. Set `SMTP_USER` to the SMTP login shown in Brevo, `SMTP_PASS` to an SMTP key, and `SMTP_FROM` to a verified sender with the display name CIRCLE. Publish the DNS records shown by Brevo to send from a CIRCLE-owned domain. Configure the same variables as backend secrets on the hosting platform.

After activation, request an OTP for a controlled inbox and confirm arrival and verification. Brevo Free includes 300 sends per day. Its queue can delay delivery after the daily limit, so queued OTPs may expire before arrival.

See [Brevo SMTP setup](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP) and [free limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan).

## Verify ImageKit Free

1. Sign in to the CIRCLE ImageKit account and keep it on the Forever Free plan.
2. Set `IMAGEKIT_URL_ENDPOINT` and `IMAGEKIT_PRIVATE_KEY` in the ignored backend environment. Use a restricted key with read and write access to media. Keep the private key out of Web and Mobile configuration.
3. From the workspace root, run `npm run verify:imagekit`. The command creates private GIF and ZIP probes, verifies that unsigned delivery is rejected, checks signed downloads against the original bytes, and removes the probes.
4. Set `IMAGEKIT_CIRCLE_ATTACHMENTS_ENABLED=true` in the backend environment, then restart the backend. Set all three variables in the production backend's secret configuration before deploying Web and Mobile with this API.
5. In Circle Chat on Web and Mobile, send an image, GIF, PDF or ZIP up to 8 MB and open it as a member. Check that a nonmember cannot request a delivery link. Attachment references are stored in CIRCLE and delivery links expire within five minutes.

The ImageKit setting covers new uploads for Chat, profile and Circle avatars, Moments, and Albums. Avatars are delivered over public CDN URLs. Moments and album assets are uploaded privately and CIRCLE issues signed URLs to authorized viewers. Keep the persistent storage volume that serves existing local uploads until those assets have been migrated. The Forever Free account has a 3 GB storage limit and 20 GB of delivery bandwidth per calendar month. Uploads stop at the storage limit and media delivery stops until the monthly bandwidth resets. Check both in the ImageKit dashboard before inviting production users.

See [ImageKit plans](https://imagekit.io/plans), [API keys](https://imagekit.io/docs/api-keys) and [private media delivery](https://imagekit.io/docs/media-delivery-basic-security).
