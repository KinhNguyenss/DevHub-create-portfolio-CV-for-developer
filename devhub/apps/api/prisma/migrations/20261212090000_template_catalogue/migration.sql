-- FR-TPL-02: admins manage the template catalogue. Additive only.
ALTER TYPE "ModerationAction" ADD VALUE 'update_template';

ALTER TABLE "templates"
  ADD COLUMN "tagline" VARCHAR(200) NOT NULL DEFAULT '',
  ADD COLUMN "categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
