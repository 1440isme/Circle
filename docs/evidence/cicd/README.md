# CI/CD evidence

Figures from GitHub Actions on 2026-12-30, `ci-cd.yml` only (first run 2026-12-06):

- 213 runs, 200 successful (93.90%), 13 not successful.
- 6 runs on `main`. The SSH step was skipped in the first four, stopped early in the fifth and completed in
  [run 52689679184](https://github.com/1440isme/Circle/actions/runs/52689679184), which deployed the API of release 1.2.0 to the VPS.
- The web application deploys automatically on Vercel: 147 completed deployments up to 2026-12-23, 4 of them for commits on `main` ([list](vercel-deployments.csv)).

Details: [`10-cau-hinh-pipeline-ci-cd-lich-su-chay-va-link-trien-khai.md`](../../submission-hcmute/10-cau-hinh-pipeline-ci-cd-lich-su-chay-va-link-trien-khai.md)
and [`ci-cd-architecture.md`](./ci-cd-architecture.md).

An earlier version claimed 14 automated deployments and a 92.8% success rate. Neither figure matches the recorded history.
