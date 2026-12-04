-- CreateTable
CREATE TABLE "watchlists" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "code_departements" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cpv_prefixes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "entreprises_suivies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "montant_min" DOUBLE PRECISION NOT NULL DEFAULT 5000000,
    "stades_cibles" "StadeOperation"[] DEFAULT ARRAY[]::"StadeOperation"[],
    "webhook_url" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "watchlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_notifications" (
    "id" TEXT NOT NULL,
    "watchlist_id" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lu" BOOLEAN NOT NULL DEFAULT false,
    "webhook_sent" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alert_notifications_lu_idx" ON "alert_notifications"("lu");

-- CreateIndex
CREATE UNIQUE INDEX "alert_notifications_watchlist_id_operation_id_key" ON "alert_notifications"("watchlist_id", "operation_id");

-- AddForeignKey
ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_watchlist_id_fkey" FOREIGN KEY ("watchlist_id") REFERENCES "watchlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_notifications" ADD CONSTRAINT "alert_notifications_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
