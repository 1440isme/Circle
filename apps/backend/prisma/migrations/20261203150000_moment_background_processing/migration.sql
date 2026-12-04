CREATE TYPE "MomentProcessingStatus" AS ENUM ('PROCESSING', 'READY', 'FAILED');
CREATE TYPE "MomentFileStatus" AS ENUM ('UPLOADING', 'PENDING', 'READY', 'FAILED');

ALTER TABLE "Moment"
  ADD COLUMN "clientDraftId" TEXT,
  ADD COLUMN "processingStatus" "MomentProcessingStatus" NOT NULL DEFAULT 'READY',
  ADD COLUMN "publicationPending" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publicationLeaseUntil" TIMESTAMP(3);

ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");
CREATE UNIQUE INDEX "Moment_authorId_clientDraftId_key" ON "Moment"("authorId", "clientDraftId");
CREATE INDEX "Moment_processingStatus_publicationPending_publicationLease_idx"
  ON "Moment"("processingStatus", "publicationPending", "publicationLeaseUntil");

CREATE TABLE "MomentProcessingFile" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "draftId" TEXT NOT NULL,
  "part" TEXT NOT NULL,
  "momentId" TEXT,
  "imageKitId" TEXT,
  "publicUrl" TEXT,
  "key" TEXT,
  "status" "MomentFileStatus" NOT NULL DEFAULT 'UPLOADING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMP(3),
  "leaseToken" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MomentProcessingFile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MomentProcessingFile_momentId_fkey"
    FOREIGN KEY ("momentId") REFERENCES "Moment"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MomentProcessingFile_ownerId_draftId_part_key"
  ON "MomentProcessingFile"("ownerId", "draftId", "part");
CREATE INDEX "MomentProcessingFile_status_nextAttemptAt_leaseUntil_idx"
  ON "MomentProcessingFile"("status", "nextAttemptAt", "leaseUntil");
CREATE INDEX "MomentProcessingFile_momentId_idx" ON "MomentProcessingFile"("momentId");
