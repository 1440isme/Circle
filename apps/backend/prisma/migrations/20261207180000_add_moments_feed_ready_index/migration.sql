-- K2: Composite partial index for Moment feed queries (READY + non-deleted ordered by createdAt DESC)
CREATE INDEX IF NOT EXISTS "idx_moments_feed_ready"
  ON "Moment" ("processingStatus", "createdAt" DESC, "id" DESC)
  WHERE "deletedAt" IS NULL;
