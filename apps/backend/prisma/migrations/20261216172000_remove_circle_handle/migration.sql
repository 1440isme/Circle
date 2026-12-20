-- DropIndex
DROP INDEX IF EXISTS "Circle_handle_key";

-- DropIndex
DROP INDEX IF EXISTS "Circle_handle_idx";

-- AlterTable
ALTER TABLE "Circle" DROP COLUMN IF EXISTS "handle";
