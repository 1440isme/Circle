CREATE TABLE "GrowthCampaign" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "label" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "User" ADD COLUMN "growthCampaignId" TEXT REFERENCES "GrowthCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Circle" ADD COLUMN "growthCampaignId" TEXT REFERENCES "GrowthCampaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "User_growthCampaignId_createdAt_idx" ON "User"("growthCampaignId","createdAt");
CREATE INDEX "Circle_growthCampaignId_createdAt_idx" ON "Circle"("growthCampaignId","createdAt");
