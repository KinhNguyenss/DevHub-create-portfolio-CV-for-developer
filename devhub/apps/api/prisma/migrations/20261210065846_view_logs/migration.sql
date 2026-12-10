-- CreateTable
CREATE TABLE "view_logs" (
    "id" UUID NOT NULL,
    "portfolio_id" UUID NOT NULL,
    "source" VARCHAR(100) NOT NULL DEFAULT 'direct',
    "viewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "view_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "view_logs_portfolio_id_viewed_at_idx" ON "view_logs"("portfolio_id", "viewed_at");

-- CreateIndex
CREATE INDEX "view_logs_viewed_at_idx" ON "view_logs"("viewed_at");

-- AddForeignKey
ALTER TABLE "view_logs" ADD CONSTRAINT "view_logs_portfolio_id_fkey" FOREIGN KEY ("portfolio_id") REFERENCES "portfolios"("portfolio_id") ON DELETE CASCADE ON UPDATE CASCADE;
