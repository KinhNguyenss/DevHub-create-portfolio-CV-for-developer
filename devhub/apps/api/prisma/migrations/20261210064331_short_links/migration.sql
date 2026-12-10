-- CreateTable
CREATE TABLE "short_links" (
    "id" UUID NOT NULL,
    "code" VARCHAR(12) NOT NULL,
    "user_id" UUID NOT NULL,
    "portfolio_id" UUID,
    "cv_id" UUID,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "short_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "short_links_code_key" ON "short_links"("code");

-- CreateIndex
CREATE UNIQUE INDEX "short_links_portfolio_id_key" ON "short_links"("portfolio_id");

-- CreateIndex
CREATE UNIQUE INDEX "short_links_cv_id_key" ON "short_links"("cv_id");

-- CreateIndex
CREATE INDEX "short_links_user_id_idx" ON "short_links"("user_id");

-- AddForeignKey
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("portfolio_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("cv_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Exactly one target: a portfolio or a CV.
ALTER TABLE "short_links" ADD CONSTRAINT "short_links_one_target" CHECK (num_nonnulls("portfolio_id", "cv_id") = 1);
