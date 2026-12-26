# Technical Debt Register

Last reviewed: 2026-12-26 against release `1.1.2` (`a70d2edf`) and PR #295 (`e3602e52`). PR #298 (`a01a0425`) is built on #295. Neither pull request is merged.

| ID | Debt | Impact | State | Closes when |
| --- | --- | --- | --- | --- |
| TD-01 | Release 1.1.2 ships dependencies with 30 production advisories (3 critical, 12 high). | Known vulnerabilities in the deployed version. | Fixed in PR #295. PR #298 also clears the later `domutils` advisory; its audit reports 0. | Both are merged, released and deployed. |
| TD-02 | A new access token is compared with the credential-change time at one-second precision. After activation or a password reset, the token can be rejected for up to 15 minutes. | Users are signed out right after signing in. | Fixed in PR #298 with 3 unit regressions and one API regression. | PR #298 is reviewed and merged. |
| TD-03 | Message history exceeded the 80 ms target at 20 connections in 1.1.2. | Slow channel opening under load. | Fixed in PR #295 for readers of the same page. | Measured again with readers on different pages. |
| TD-04 | An interrupted moment job could call the push service twice. | Duplicate push notification. | Fixed in PR #295 with an integration test. | PR #295 is merged. |
| TD-05 | Stage 6 has never executed its SSH step. It now also requires `VPS_KNOWN_HOSTS`. | No automated API deployment. The web app deploys through Vercel. | Open. | The secret is added and one run records the deployed commit. |
| TD-06 | API acceptance and browser suites do not run in CI. | Regressions are found late. | Stage 3b added in PR #298 and passed in [run 51938827577](https://github.com/1440isme/Circle/actions/runs/51938827577). | PR #298 is merged. |
| TD-07 | `/api/v1/health` returns HTTP 200 when only Redis is down. | A status-only monitor misses the outage. | `uptime.yml` in PR #298 checks both fields. | The workflow is on the default branch and an alert has been tested. |
| TD-08 | At a 1366 px viewport, the action bar covers the planning table header and the album title. | Content is partly hidden on common laptops. | Open. Reproduced on 2026-12-26. Not visible at 1640 px. | Layout corrected and covered by a browser test. |
| TD-09 | TURN is an optional Compose profile. | Calls can fail behind strict NAT. | Open. | TURN is enabled and a call between two real networks is recorded. |
| TD-10 | Local file storage supports one backend writer. | The backend cannot scale out. | Accepted, see [ADR-004](./ADR/ADR-004-media-storage.md). | Files move to object storage. |
| TD-11 | Rollback has not been rehearsed. | Unknown recovery time. | Open. | A rehearsal log records the time and the verified version. |

Priority: TD-02, TD-01, TD-05, TD-08, then the remaining items.
