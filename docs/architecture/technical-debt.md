# Technical Debt Register

Last reviewed: 2026-12-26 against release `1.1.2` (`a70d2edf`) and `develop` (`ed1b83e`). PR #295 and PR #298 are merged into `develop` and not yet released.

| ID | Debt | Impact | State | Closes when |
| --- | --- | --- | --- | --- |
| TD-01 | Release 1.1.2 ships dependencies with 30 production advisories (3 critical, 12 high). | Known vulnerabilities in the deployed version. | Fixed on `develop`; the audit reports 0. | Released and deployed. |
| TD-02 | A new access token is compared with the credential-change time at one-second precision. After activation or a password reset, the token can be rejected for up to 15 minutes. | Users are signed out right after signing in. | Fixed in PR #298 with 3 unit regressions and one API regression, merged. | Released and deployed. |
| TD-03 | Message history exceeded the 80 ms target at 20 connections in 1.1.2. | Slow channel opening under load. | Fixed in PR #295 for readers of the same page. | Measured again with readers on different pages. |
| TD-04 | An interrupted moment job could call the push service twice. | Duplicate push notification. | Closed. Merged with an integration test. | Done. |
| TD-05 | Stage 6 has never executed its SSH step. All required secrets, including `VPS_KNOWN_HOSTS`, are configured since 2026-12-26. | No automated API deployment. The web app deploys through Vercel. | Open. | One run on `main` records the deployed commit. |
| TD-06 | API acceptance and browser suites do not run in CI. | Regressions are found late. | Closed. Stage 3b passes on `develop` in [run 51949456254](https://github.com/1440isme/Circle/actions/runs/51949456254). | Done. |
| TD-07 | `/api/v1/health` returns HTTP 200 when only Redis is down. | A status-only monitor misses the outage. | `uptime.yml` in PR #298 checks both fields. | The workflow is on the default branch and an alert has been tested. |
| TD-08 | At a 1366 px viewport and on the Pixel 7 preset, the action bar covers the planning table header and the album title. | Content is partly hidden on common laptops. | Fixed with `useFloatingToolbarInset` and covered by `toolbar-overlap.spec.ts`. | Reviewed and merged. |
| TD-09 | TURN is an optional Compose profile. | Calls can fail behind strict NAT. | Open. A manual call on 2026-12-20 between an iPhone 17 Pro Max and a Xiaomi Redmi Note 15 Pro over 5G, with TURN enabled, worked. Whether media was relayed was not recorded. | TURN is enabled and a call between two real networks is recorded. |
| TD-10 | Local file storage supports one backend writer. | The backend cannot scale out. | Accepted, see [ADR-004](./ADR/ADR-004-media-storage.md). | Files move to object storage. |
| TD-11 | Rollback has not been rehearsed. | Unknown recovery time. | Open. | A rehearsal log records the time and the verified version. |

Priority: release `develop` (closes TD-01 and TD-02, exercises TD-05 and TD-07), then the remaining items.
