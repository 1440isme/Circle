# Automated Test & Coverage Evidence Report (`#23`)

> First measurement, kept for comparison. Current figures: [README](./README.md).

- **Generated:** 2026-12-06 05:31 UTC
- **Command:** `npm test -w @circle/backend -- --runInBand --coverage`
- **Test Suites:** 39 passed (plus 1 PostgreSQL integration suite), **411 passed tests**, 0 failures
- **Statements:** **70.55%** (4035/5719) — Target >= 70% (PASS)
- **Lines:** **71.74%** (3771/5256) — Target >= 70% (PASS)
- **Functions:** **65.91%** (588/892)
- **Branches:** **57.5%** (2014/3502)
- **HTML Coverage Artifact:** [backend-coverage-summary.html](./backend-coverage-summary.html)

## Per-File Coverage Summary

| File | Statements | Branches | Functions | Lines |
| :--- | ---: | ---: | ---: | ---: |
| `apps/backend/src/app.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/19) |
| `apps/backend/src/common/decorators/admin-portal.decorator.ts` | 100.00% | 100.00% | 100.00% | 100.00% (3/3) |
| `apps/backend/src/common/decorators/current-user.decorator.ts` | 100.00% | 50.00% | 100.00% | 100.00% (5/5) |
| `apps/backend/src/common/decorators/public.decorator.ts` | 100.00% | 100.00% | 100.00% | 100.00% (3/3) |
| `apps/backend/src/common/decorators/roles.decorator.ts` | 100.00% | 100.00% | 100.00% | 100.00% (3/3) |
| `apps/backend/src/common/guards/jwt-auth.guard.ts` | 44.44% | 0.00% | 0.00% | 37.50% (6/16) |
| `apps/backend/src/common/guards/roles.guard.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/10) |
| `apps/backend/src/common/pipes/zod-validation.pipe.ts` | 90.47% | 50.00% | 100.00% | 89.47% (17/19) |
| `apps/backend/src/database/database.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/4) |
| `apps/backend/src/database/prisma.service.ts` | 71.42% | 100.00% | 0.00% | 60.00% (3/5) |
| `apps/backend/src/database/redis.service.ts` | 85.41% | 90.90% | 69.23% | 84.78% (39/46) |
| `apps/backend/src/main.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/19) |
| `apps/backend/src/modules/admin/admin-account-status.ts` | 100.00% | 100.00% | 100.00% | 100.00% (26/26) |
| `apps/backend/src/modules/admin/admin-growth.ts` | 24.13% | 0.00% | 0.00% | 25.00% (7/28) |
| `apps/backend/src/modules/admin/admin-signing-key.guard.ts` | 42.85% | 0.00% | 0.00% | 36.36% (4/11) |
| `apps/backend/src/modules/admin/admin.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% (46/46) |
| `apps/backend/src/modules/admin/admin.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/6) |
| `apps/backend/src/modules/admin/admin.service.ts` | 96.77% | 72.85% | 100.00% | 97.81% (134/137) |
| `apps/backend/src/modules/auth/auth.controller.ts` | 88.76% | 100.00% | 62.96% | 88.50% (77/87) |
| `apps/backend/src/modules/auth/auth.module.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/12) |
| `apps/backend/src/modules/auth/auth.service.ts` | 82.55% | 64.15% | 96.66% | 84.41% (260/308) |
| `apps/backend/src/modules/auth/dto/change-password.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/forgot-password.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/login.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/refresh-token.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/register.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/resend-otp.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/reset-password.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/update-profile.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/dto/verify-otp.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/auth/google-auth.controller.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/17) |
| `apps/backend/src/modules/auth/google-auth.service.ts` | 83.62% | 75.89% | 100.00% | 89.04% (130/146) |
| `apps/backend/src/modules/auth/strategies/jwt.strategy.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/12) |
| `apps/backend/src/modules/auth/turnstile.service.ts` | 92.85% | 76.00% | 100.00% | 92.50% (37/40) |
| `apps/backend/src/modules/calls/calls.controller.ts` | 0.00% | 0.00% | 0.00% | 0.00% (0/31) |
| `apps/backend/src/modules/calls/calls.gateway.ts` | 43.39% | 32.60% | 36.36% | 44.00% (44/100) |
| `apps/backend/src/modules/calls/calls.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/8) |
| `apps/backend/src/modules/calls/calls.service.ts` | 67.64% | 39.70% | 75.00% | 70.07% (89/127) |
| `apps/backend/src/modules/chat/chat.controller.ts` | 88.67% | 100.00% | 68.42% | 88.23% (45/51) |
| `apps/backend/src/modules/chat/chat.gateway.ts` | 39.25% | 27.88% | 21.56% | 40.51% (79/195) |
| `apps/backend/src/modules/chat/chat.module.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/9) |
| `apps/backend/src/modules/chat/chat.service.ts` | 80.09% | 49.12% | 72.00% | 81.18% (164/202) |
| `apps/backend/src/modules/chat/link-preview.util.ts` | 92.98% | 82.50% | 72.72% | 97.00% (97/100) |
| `apps/backend/src/modules/circle-tools/circle-tools.controller.ts` | 41.01% | 54.71% | 6.75% | 40.40% (101/250) |
| `apps/backend/src/modules/circle-tools/circle-tools.module.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/9) |
| `apps/backend/src/modules/circle-tools/circle-tools.service.ts` | 65.82% | 52.16% | 74.74% | 66.25% (803/1212) |
| `apps/backend/src/modules/circle-tools/dto/circle-tools.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (28/28) |
| `apps/backend/src/modules/circles/circles.controller.ts` | 87.65% | 100.00% | 68.75% | 87.34% (69/79) |
| `apps/backend/src/modules/circles/circles.module.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/8) |
| `apps/backend/src/modules/circles/circles.service.ts` | 80.83% | 66.02% | 85.71% | 81.01% (320/395) |
| `apps/backend/src/modules/circles/dto/create-circle.dto.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/3) |
| `apps/backend/src/modules/circles/dto/update-circle.dto.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/3) |
| `apps/backend/src/modules/mail/mail.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/3) |
| `apps/backend/src/modules/mail/mail.service.ts` | 100.00% | 89.47% | 100.00% | 100.00% (39/39) |
| `apps/backend/src/modules/moderation/moderation.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% (28/28) |
| `apps/backend/src/modules/moderation/moderation.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/7) |
| `apps/backend/src/modules/moderation/moderation.service.ts` | 93.26% | 81.81% | 93.54% | 98.26% (170/173) |
| `apps/backend/src/modules/moments/moment-processing.worker.ts` | 17.39% | 0.00% | 0.00% | 16.66% (10/60) |
| `apps/backend/src/modules/moments/moments.controller.ts` | 91.42% | 50.00% | 75.00% | 90.90% (30/33) |
| `apps/backend/src/modules/moments/moments.module.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/10) |
| `apps/backend/src/modules/moments/moments.service.ts` | 71.87% | 62.56% | 66.66% | 75.44% (126/167) |
| `apps/backend/src/modules/notifications/calendar-reminder.service.ts` | 89.58% | 66.66% | 72.72% | 89.74% (35/39) |
| `apps/backend/src/modules/notifications/dto/query-notifications.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (1/1) |
| `apps/backend/src/modules/notifications/dto/register-device-token.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (2/2) |
| `apps/backend/src/modules/notifications/notification-events.service.ts` | 75.00% | 56.16% | 94.73% | 81.53% (53/65) |
| `apps/backend/src/modules/notifications/notifications.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% (35/35) |
| `apps/backend/src/modules/notifications/notifications.module.ts` | 0.00% | 100.00% | 0.00% | 0.00% (0/10) |
| `apps/backend/src/modules/notifications/notifications.service.ts` | 71.13% | 35.08% | 85.71% | 72.04% (67/93) |
| `apps/backend/src/modules/notifications/push-notification.service.ts` | 60.56% | 20.58% | 75.00% | 62.50% (40/64) |
| `apps/backend/src/modules/storage/cloudinary-video.service.ts` | 83.33% | 57.14% | 75.00% | 84.61% (33/39) |
| `apps/backend/src/modules/storage/dto/storage.dto.ts` | 100.00% | 100.00% | 100.00% | 100.00% (2/2) |
| `apps/backend/src/modules/storage/imagekit-storage.service.ts` | 68.63% | 54.30% | 54.16% | 72.08% (142/197) |
| `apps/backend/src/modules/storage/jpeg-dimensions.ts` | 70.83% | 72.22% | 100.00% | 88.88% (16/18) |
| `apps/backend/src/modules/storage/storage.controller.ts` | 99.05% | 89.06% | 100.00% | 98.94% (94/95) |
| `apps/backend/src/modules/storage/storage.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/6) |
| `apps/backend/src/modules/storage/storage.service.ts` | 84.17% | 72.46% | 100.00% | 86.71% (111/128) |
| `apps/backend/src/modules/support/support.controller.ts` | 100.00% | 100.00% | 100.00% | 100.00% (29/29) |
| `apps/backend/src/modules/support/support.module.ts` | 0.00% | 100.00% | 100.00% | 0.00% (0/5) |
| `apps/backend/src/modules/support/support.service.ts` | 98.66% | 91.11% | 88.88% | 98.36% (60/61) |
