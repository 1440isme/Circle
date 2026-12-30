# Security & Dependency Audit Report (`#24` — TC2.4)

> First audit, kept for comparison. Current result: [README](./README.md).

- **Date:** 2026-12-06
- **Branch:** `ops/24-perf-security-cicd`

## 1. Secret Leak Scan (Zero Secret Leaks Hard Gate)

- **Command:** `./scripts/check-secrets.sh --all`
- **CI Enforcement:** [.github/workflows/secret-scan.yml](../../../.github/workflows/secret-scan.yml) (runs on every PR and push)
- **Result:** **PASS** — `848 files checked in mode 'all'. Zero secret leaks detected.`

## 2. Production Dependency Audit (`npm audit --omit=dev`)

- **Command:** `npm audit --omit=dev --json`
- **Snapshot:**

| Severity | Count |
| :--- | ---: |
| Critical | 3 |
| High | 13 |
| Moderate | 10 |
| Low | 1 |
| **Total** | **27** |

## 3. Remediation & Ongoing Policy

- Automated secret scanning (`secret-scan.yml`) and pre-commit hooks block any credential leak before merge.
- Continuous `npm audit --omit=dev --audit-level=high` is integrated into [.github/workflows/ci-cd.yml](../../../.github/workflows/ci-cd.yml) as an advisory security gate so transitive advisories in Expo/Next.js/NestJS dependencies are tracked without breaking builds silently.
- Direct application dependencies should be upgraded via planned minor/major bumps in dedicated PRs with regression testing.
