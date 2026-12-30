# Rollback Rehearsal (TD-11)

- **Date:** 2026-12-29
- **Environment:** Local machine, not the production server. The services came from `docker-compose.prod.yml` with test credentials and synthetic data (76 accounts).
- **Versions:** API 1.1.2 (`a70d2edf`) and the branch `fix/304-call-capacity-and-minimize`.
- **Scripts:** [backup-database.sh](../../../scripts/backup-database.sh) and [rollback.sh](../../../scripts/rollback.sh)

| Step | Result |
| :--- | :--- |
| Start 1.1.2 with data | 76 accounts, 2 messages, health `ok` |
| Back up, then start the new version | Healthy after 16 s, same data |
| Add a message and mark one migration that 1.1.2 does not know | 3 messages |
| `./scripts/rollback.sh` | 1.1.2 healthy after **6 s**, 3 messages kept |
| Start the new version again, then `./scripts/rollback.sh backups/<file>.dump` | 1.1.2 healthy after **7 s**, back to the 2 messages of the backup. The replaced database was kept under another name. |

## Findings

- The Dockerfile of tag 1.1.2 does not copy `apps/backend/node_modules`, so an image built from that tag stops with `Cannot find module 'web-push'`. The rehearsal added that one line, which `develop` already has. A rollback must therefore use the image that was running, not a new build. The deployment now keeps it as `circle-backend:previous`.
- 1.1.2 has no `/health/live`. The container check falls back to `/health`, otherwise the older version would be reported as unhealthy.
- The times exclude building images and depend on the size of the database.
