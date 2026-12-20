-- AlterTable
ALTER TABLE "CircleMember"
    ADD COLUMN IF NOT EXISTS "lastReadChatAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "lastViewedMomentsAt" TIMESTAMP(3);
