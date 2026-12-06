-- DropIndex
DROP INDEX IF EXISTS "PollVote_pollId_memberId_key";

-- AlterTable
ALTER TABLE "GroupPoll" ADD COLUMN IF NOT EXISTS "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "isMultipleChoice" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PlanningSheet" ADD COLUMN IF NOT EXISTS "metadata" JSONB,
ADD COLUMN IF NOT EXISTS "templateType" TEXT NOT NULL DEFAULT 'custom';

-- AlterTable
ALTER TABLE "SheetColumn" ADD COLUMN IF NOT EXISTS "columnConfig" JSONB,
ADD COLUMN IF NOT EXISTS "columnType" TEXT NOT NULL DEFAULT 'text';

-- CreateTable
CREATE TABLE IF NOT EXISTS "CircleMeetingPoint" (
    "id" TEXT NOT NULL,
    "circleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "address" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CircleMeetingPoint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CircleMeetingPoint_circleId_key" ON "CircleMeetingPoint"("circleId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CircleMeetingPoint_circleId_idx" ON "CircleMeetingPoint"("circleId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PollVote_pollId_memberId_optionId_key" ON "PollVote"("pollId", "memberId", "optionId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CircleMeetingPoint_circleId_fkey'
  ) THEN
    ALTER TABLE "CircleMeetingPoint" ADD CONSTRAINT "CircleMeetingPoint_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
