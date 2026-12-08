-- CreateEnum
CREATE TYPE "CalendarEventType" AS ENUM ('EVENT', 'REMINDER', 'ANNIVERSARY');

-- AlterTable
ALTER TABLE "CalendarEvent"
ADD COLUMN "eventType" "CalendarEventType" NOT NULL DEFAULT 'EVENT',
ADD COLUMN "isAllDay" BOOLEAN NOT NULL DEFAULT false;

-- DropIndex
DROP INDEX "CalendarEventRsvp_eventId_userId_key";

-- AlterTable
ALTER TABLE "CalendarEventRsvp"
ADD COLUMN "occurrenceDate" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "CalendarEventRsvp_eventId_occurrenceDate_idx" ON "CalendarEventRsvp"("eventId", "occurrenceDate");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarEventRsvp_eventId_userId_occurrenceDate_key" ON "CalendarEventRsvp"("eventId", "userId", "occurrenceDate");
