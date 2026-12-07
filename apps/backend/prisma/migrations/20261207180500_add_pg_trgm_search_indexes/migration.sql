-- K3: Enable pg_trgm and add GIN trigram indexes for message search and user profile lookup
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "idx_message_content_trgm"
  ON "Message" USING gin ("content" gin_trgm_ops)
  WHERE "deletedAt" IS NULL;

CREATE INDEX IF NOT EXISTS "idx_user_profile_handle_trgm"
  ON "UserProfile" USING gin ("handle" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "idx_user_profile_display_name_trgm"
  ON "UserProfile" USING gin ("displayName" gin_trgm_ops);
