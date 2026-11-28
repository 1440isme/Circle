CREATE TYPE "SupportKind" AS ENUM ('HELP', 'FEEDBACK');
CREATE TYPE "SupportStatus" AS ENUM ('OPEN', 'WAITING_USER', 'RESOLVED');

CREATE TABLE "SupportCase" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "kind" "SupportKind" NOT NULL,
  "subject" TEXT NOT NULL,
  "status" "SupportStatus" NOT NULL DEFAULT 'OPEN',
  "assigneeId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "SupportMessage" (
  "id" TEXT PRIMARY KEY,
  "caseId" TEXT NOT NULL REFERENCES "SupportCase"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "actorId" TEXT NOT NULL,
  "staff" BOOLEAN NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "SupportCase_userId_updatedAt_idx" ON "SupportCase"("userId", "updatedAt");
CREATE INDEX "SupportCase_status_updatedAt_idx" ON "SupportCase"("status", "updatedAt");
CREATE INDEX "SupportMessage_caseId_createdAt_idx" ON "SupportMessage"("caseId", "createdAt");
