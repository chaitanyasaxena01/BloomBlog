ALTER TABLE "Post"
  ADD COLUMN "excerpt" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "readingTime" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "publishedAt" TIMESTAMP(3),
  ALTER COLUMN "status" SET DEFAULT 'published';

UPDATE "Post"
  SET "publishedAt" = "createdAt"
  WHERE "status" IN ('active', 'published') AND "publishedAt" IS NULL;

CREATE INDEX "Post_publishedAt_idx" ON "Post"("publishedAt");
