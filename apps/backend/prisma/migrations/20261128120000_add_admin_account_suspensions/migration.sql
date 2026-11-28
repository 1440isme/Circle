ALTER TABLE "User"
ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "sessionsValidAfter" TIMESTAMP(3);

CREATE TABLE "AdminAccountAudit" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "suspended" BOOLEAN NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdminAccountAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminAccountAudit_targetId_createdAt_idx"
ON "AdminAccountAudit"("targetId", "createdAt");
