-- Align User model with Clerk (id is Clerk user id, drop local password)

-- Drop FK so we can reshape User
ALTER TABLE "Post" DROP CONSTRAINT IF EXISTS "Post_userId_fkey";

-- Drop password column if present
ALTER TABLE "User" DROP COLUMN IF EXISTS "password";

-- Remove default uuid generation if any (Clerk supplies id)
ALTER TABLE "User" ALTER COLUMN "id" DROP DEFAULT;

-- Ensure Post defaults match app status model
ALTER TABLE "Post" ALTER COLUMN "status" SET DEFAULT 'active';

-- Re-add FK with cascade delete
ALTER TABLE "Post" ADD CONSTRAINT "Post_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Helpful indexes
CREATE INDEX IF NOT EXISTS "Post_userId_idx" ON "Post"("userId");
CREATE INDEX IF NOT EXISTS "Post_status_idx" ON "Post"("status");
