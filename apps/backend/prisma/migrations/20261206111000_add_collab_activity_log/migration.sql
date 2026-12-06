-- CreateTable
CREATE TABLE "CollabActivityLog" (
    "id" TEXT NOT NULL,
    "circleId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorName" TEXT,
    "action" TEXT NOT NULL,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CollabActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CollabActivityLog_circleId_idx" ON "CollabActivityLog"("circleId");

-- CreateIndex
CREATE INDEX "CollabActivityLog_entityType_entityId_createdAt_idx" ON "CollabActivityLog"("entityType", "entityId", "createdAt");

-- AddForeignKey
ALTER TABLE "CollabActivityLog" ADD CONSTRAINT "CollabActivityLog_circleId_fkey" FOREIGN KEY ("circleId") REFERENCES "Circle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
