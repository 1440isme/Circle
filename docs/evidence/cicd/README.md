# CI/CD evidence

Figures from GitHub Actions on 2026-12-26, `ci-cd.yml` only (first run 2026-12-06):

- 179 runs, 174 successful (97.21%), 5 failed.
- 4 runs on `main`. The SSH step to the VPS was skipped in all four because its credentials were added later.
- The web application deploys automatically on Vercel: 147 completed deployments, 4 of them for commits on `main` ([list](vercel-deployments.csv)).

Details: [`10-cau-hinh-pipeline-ci-cd-lich-su-chay-va-link-trien-khai.md`](../../submission-hcmute/10-cau-hinh-pipeline-ci-cd-lich-su-chay-va-link-trien-khai.md)
and [`ci-cd-architecture.md`](./ci-cd-architecture.md).

An earlier version claimed 14 automated deployments and a 92.8% success rate. Neither figure matches the recorded history.
