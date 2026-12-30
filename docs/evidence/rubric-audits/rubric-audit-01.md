# Rubric Audit 01 — Mid-Term Self-Assessment (W01–W05 Checkpoint & Live Status)

- **Issue:** `#13` (`TASK-EVIDENCE-001`, Parent Epic: `#19`)
- **Project:** CIRCLE — Group Connectivity & Interaction Social Platform
- **Engineers:** Truong Cong Binh (`23110184`) & Ninh Thi My Hanh (`23110210`)
- **Audit Scope:** Pre-50% milestone verification (W01–W05 evidence package) with current repository verification snapshot (`2026-12-06`)
- **Benchmark:** Official Course Rubric Level 5 (`PROJECT_GOD.md` §7 & §35)

---

## 1. Weekly Reports Package Verification (W01–W05)

All five required weekly progress reports for the W01–W05 checkpoint are present, structured with all 5 mandatory sections (completed work, pending work, blockers, questions, next-week plan), and include explicit AI/LLM usage declarations:

| Week | Report File | Scope Covered | Status |
| :--- | :--- | :--- | :--- |
| W01 | [W01.md](../weekly-reports/W01.md) | Problem research, competitor analysis, KPI baseline, repo setup | Verified |
| W02 | [W02.md](../weekly-reports/W02.md) | SRS, Use Cases, SDD, C4 & ERD architecture diagrams | Verified |
| W03 | [W03.md](../weekly-reports/W03.md) | Monorepo scaffold, NestJS + Prisma + PostgreSQL + Redis, Next.js & Expo setup | Verified |
| W04 | [W04.md](../weekly-reports/W04.md) | Authentication (JWT + refresh rotation), user profiles, RBAC foundation | Verified |
| W05 | [W05.md](../weekly-reports/W05.md) | Circle Core, invites, ownership transfer, Web + Mobile parity | Verified |

> Continuous reporting extends beyond W05 through [W11.md](../weekly-reports/W11.md).

---

## 2. Ten Hard Gates Compliance Audit (G1–G10)

| Gate | Requirement (`PROJECT_GOD.md` §7) | Current Evidence | Status |
| :--- | :--- | :--- | :--- |
| **G1** | Final product commitment & measurable KPIs before 50% milestone | [kpi-baseline.md](../../research/kpi-baseline.md), [04-ban-cam-ket-san-pham-va-bo-metric-danh-gia.md](../../submission-hcmute/04-ban-cam-ket-san-pham-va-bo-metric-danh-gia.md) | PASS |
| **G2** | Weekly progress reports (≥1 report/week) | [W01.md](../weekly-reports/W01.md) – [W11.md](../weekly-reports/W11.md) | PASS |
| **G3** | AI usage declaration & structured log | [docs/ai-usage/log.md](../../ai-usage/log.md) (270+ `AI-XXXX` entries), enforced by CI | PASS |
| **G4** | AI log consistency with Git history | [.github/workflows/ai-log-check.yml](../../../.github/workflows/ai-log-check.yml) + pre-commit hook | PASS |
| **G5** | Documented automated testing evidence | 370/370 backend Jest tests passing (23 suites, incl. PostgreSQL integration); coverage expansion & E2E tracked in `#23` | IN PROGRESS (`#23`) |
| **G6** | Working CI/CD pipeline at defense | 3 active GitHub Actions checks (`agent-map-check`, `secret-scan`, `ai-log-check`); full build/test/deploy pipeline tracked in `#24` | IN PROGRESS (`#24`) |
| **G7** | Authentic real-user experiment (≥10 users, SUS/TCR) | Experiment framework prepared in [docs/experiments/README.md](../../experiments/README.md); execution tracked in `#25` | PENDING (`#25`) |
| **G8** | Repository accessibility & working setup instructions | Public GitHub repository + [local-development.md](../../getting-started/local-development.md) | PASS |
| **G9** | Scope proportionality (2 students / 19 weeks) | Full Web + Mobile + NestJS + Realtime + Admin Portal delivered within registered scope (`PROJECT_GOD.md` §2.2) | PASS |
| **G10** | Academic integrity & peer-review discipline | Mandatory cross-review between Binh & Hanh, zero self-merge, zero AI co-author attribution | PASS |

---

## 3. Rubric Evidence Matrix (`PROJECT_GOD.md` §35)

| Criterion | Target (Level 5) | Repository Evidence | Status |
| :--- | :--- | :--- | :--- |
| **TC1** | Stakeholders/surveys, ≥3 competitors, ≥5 KPIs | [problem-statement.md](../../research/problem-statement.md), [kpi-baseline.md](../../research/kpi-baseline.md), [scope.md](../../research/scope.md) | PASS |
| **TC2.1** | 100% AC, ≥4 diagrams, ≥5 NFRs, diagram/code match | [SRS.md](../../requirements/SRS.md), [SDD.md](../../architecture/SDD.md), [c4-model.md](../../architecture/diagrams/c4-model.md), [erd.md](../../architecture/diagrams/erd.md), [class-diagram.md](../../architecture/diagrams/class-diagram.md) | PASS |
| **TC2.2** | 100% core functions (Web + Mobile + Admin), 0 demo blockers | All feature modules (`01`–`09`) merged on `develop` & verified via Brave CDP (`#134`, `#135`, `#138`, `#147`, `#148`–`#150`, `#166`, `#169`) | PASS (pending `#145` PR `#178` merge) |
| **TC2.3** | Full AI log + ≥5 documented AI error corrections | [docs/ai-usage/log.md](../../ai-usage/log.md), [agentic/memory/MEMORY.md](../../../agentic/memory/MEMORY.md) | PASS |
| **TC2.4** | 0 lint errors, 0 secrets, ≥90% reviewed PRs, weekly commits | [.github/workflows/secret-scan.yml](../../../.github/workflows/secret-scan.yml), `./scripts/check-secrets.sh`, PR history (`#1`–`#178`) | PASS |
| **TC2.5** | ≥4 test layers, core coverage ≥70%, 100% CI pass, 0 Critical bugs | Baseline: 370/370 backend Jest tests passing, **51.83% statements / 53.45% lines**; raising to ≥70% + Playwright E2E in `#23` | IN PROGRESS (`#23`) |
| **TC2.6** | ≥6 CI/CD stages, green ≥90%, ≥10 auto-deploys, HTTPS VPS + monitoring | CI gates active; full CI/CD + k6 benchmark + Traefik VPS deployment in `#24` | IN PROGRESS (`#24`) |
| **TC2.7** | ≥10 real users, TCR ≥90%, SUS ≥80, before/after iteration | Planned & structured in [11-bao-cao-thuc-nghiem-nguoi-dung-sus-va-cai-tien.md](../../submission-hcmute/11-bao-cao-thuc-nghiem-nguoi-dung-sus-va-cai-tien.md); execution in `#25` | PENDING (`#25`) |
| **TC3–TC5** | Defense rehearsal, thesis formatting, similarity ≤20%, Q&A readiness | [Thesis report](../../thesis/BaoCao-TLCN-CIRCLE.docx) & [docs/submission-hcmute/README.md](../../submission-hcmute/README.md); final defense prep in `#25` | IN PROGRESS (`#25`) |

---

## 4. Open Remediation Plan

1. **Coverage & E2E (`#23`):** Expand backend unit/integration tests to achieve ≥70% statement/line coverage, publish HTML coverage evidence under `docs/evidence/testing/`, and add core Playwright E2E test suite.
2. **Performance, Security & CI/CD (`#24`):** Run k6/autocannon latency benchmark (target p95 ≤ 80ms), execute Gitleaks + dependency audit with saved reports under `docs/evidence/static-analysis/`, and add full multi-stage CI/CD + Traefik VPS deployment configuration under `.github/workflows/` and `docs/evidence/cicd/`.
3. **Real-User Experiment & Defense (`#25`):** Conduct 10-user experiment (SUS/TCR), log post-feedback polish cycle, and finalize defense slides & live demo rehearsal.
