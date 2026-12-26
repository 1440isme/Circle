# CIRCLE browser regression tests

The suite covers 17 scenarios on Chromium desktop and Chromium with the Pixel 7 preset. Both use browser test media for calls. This suite exercises the Web client. Native devices and audio quality need separate checks.

## Local setup

Use a disposable PostgreSQL database and a separate Redis instance. Start from an empty database for every acceptance run. Set DATABASE_URL to the local test database and REDIS_URL to the local test Redis instance. Use test-only JWT secrets for the backend. Keep these out of source control.

From the repository root, with workspace dependencies installed, run the following in PowerShell. The password is generated in memory and must be available to both the seed and the Playwright process.

```powershell
$env:CIRCLE_E2E_ISOLATED = '1'
$env:CIRCLE_E2E_PASSWORD = [guid]::NewGuid().ToString('N') + 'Z8!'
node node_modules/prisma/build/index.js db push --schema apps/backend/prisma/schema.prisma
node tests/e2e/seed-local.cjs
node node_modules/@playwright/test/cli.js install chromium --only-shell
```

Run the backend on port 4000 using those test services and the Web client from apps/web on port 3000. Use http://localhost:4000/api/v1 for NEXT_PUBLIC_API_URL and http://localhost:4000 for NEXT_PUBLIC_SOCKET_URL. Keep the server bound to the test machine. Wait for /api/v1/health and the login page before invoking the tests.

```powershell
node node_modules/@playwright/test/cli.js test
```

The seed creates 26 independent Circles and 52 synthetic accounts. Each signed-in scenario uses one pair of accounts per browser configuration. The three public smoke tests need no accounts. No rate limit, membership check, or authentication control is disabled. The suite checks the active Circle, waits for the channel join acknowledgement and exercises the normal Web login flow.

The chat test checks a scrollable list and the final scroll distance. The receipt test uses two separate browser contexts. The two-party call scenarios check both participants, departure, return to the channel and one new summary for each participant. The video scenario also checks for visible video elements.

The core flow uses a pre-created Circle and checks persisted chat across reload. The public routes test checks rendering of registration and join screens. These do not demonstrate registration by email OTP or creation of a new Circle.

Stop the disposable services after testing. Browser screenshots and traces may contain test session details. Share only the summarized results.
