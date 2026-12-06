CREATE TYPE "ModerationKind" AS ENUM ('MESSAGE', 'MOMENT', 'USER', 'CIRCLE');
CREATE TYPE "ModerationStatus" AS ENUM ('OPEN', 'REVIEWING', 'NEEDS_EVIDENCE', 'RESOLVED', 'DISMISSED');
CREATE TABLE "ModerationCase" (
  "id" TEXT PRIMARY KEY,
  "openKey" TEXT UNIQUE,
  "kind" "ModerationKind" NOT NULL,
  "targetId" TEXT NOT NULL,
  "circleId" TEXT NOT NULL,
  "subjectUserId" TEXT,
  "assigneeId" TEXT,
  "status" "ModerationStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "evidenceExpiresAt" TIMESTAMP(3)
);
CREATE TABLE "ModerationReport" (
  "id" TEXT PRIMARY KEY,
  "caseId" TEXT NOT NULL REFERENCES "ModerationCase"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "reporterId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "evidence" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "ModerationAudit" (
  "id" TEXT PRIMARY KEY,
  "caseId" TEXT NOT NULL REFERENCES "ModerationCase"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "actorId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ModerationCase_status_createdAt_idx" ON "ModerationCase"("status","createdAt");
CREATE INDEX "ModerationCase_evidenceExpiresAt_idx" ON "ModerationCase"("evidenceExpiresAt");
CREATE UNIQUE INDEX "ModerationReport_caseId_reporterId_key" ON "ModerationReport"("caseId","reporterId");
CREATE INDEX "ModerationReport_reporterId_createdAt_idx" ON "ModerationReport"("reporterId","createdAt");
CREATE INDEX "ModerationAudit_caseId_createdAt_idx" ON "ModerationAudit"("caseId","createdAt");

WITH pending AS (
  SELECT *, concat("circleId", ':', "targetType", ':', coalesce("targetUserId", "circleId")) AS key
  FROM "CircleReport" WHERE "status" IN ('PENDING', 'REVIEWED')
)
INSERT INTO "ModerationCase" ("id","openKey","kind","targetId","circleId","subjectUserId","createdAt")
SELECT DISTINCT ON (key) concat('legacy-', md5(key)), key, "targetType"::text::"ModerationKind",
       coalesce("targetUserId","circleId"), "circleId", "targetUserId","createdAt"
FROM pending ORDER BY key, "createdAt", id;
INSERT INTO "ModerationReport" ("id","caseId","reporterId","reason","evidence","createdAt")
SELECT DISTINCT ON (c.id, r."reporterId") r.id, c.id, r."reporterId", r.reason,
       CASE WHEN r.details IS NULL THEN NULL ELSE jsonb_build_object('note',r.details) END, r."createdAt"
FROM "CircleReport" r JOIN "ModerationCase" c ON c."openKey" = concat(r."circleId", ':', r."targetType", ':', coalesce(r."targetUserId",r."circleId"))
WHERE r."status" IN ('PENDING', 'REVIEWED')
ORDER BY c.id, r."reporterId", r."createdAt" DESC, r.id DESC;
