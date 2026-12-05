-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('ACTIVE', 'LEFT', 'REMOVED');

-- CreateEnum
CREATE TYPE "CircleMembershipAction" AS ENUM ('JOINED', 'LEFT', 'REMOVED', 'REJOINED');

-- AlterTable
ALTER TABLE "CircleMember"
ADD COLUMN "status" "MemberStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN "leftAt" TIMESTAMP(3),
ADD COLUMN "removedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "CircleMembershipHistory" (
    "id" TEXT NOT NULL,
    "circleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" "CircleMembershipAction" NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CircleMembershipHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CircleMember_circleId_status_idx" ON "CircleMember"("circleId", "status");

-- CreateIndex
CREATE INDEX "CircleMember_userId_status_idx" ON "CircleMember"("userId", "status");

-- CreateIndex
CREATE INDEX "CircleMembershipHistory_circleId_userId_createdAt_idx" ON "CircleMembershipHistory"("circleId", "userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CircleMembershipHistory_userId_createdAt_idx" ON "CircleMembershipHistory"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "CircleMembershipHistory" ADD CONSTRAINT "CircleMembershipHistory_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircleMembershipHistory" ADD CONSTRAINT "CircleMembershipHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CircleMembershipHistory" ADD CONSTRAINT "CircleMembershipHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
