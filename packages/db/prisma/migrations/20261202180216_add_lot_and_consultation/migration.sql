-- AlterTable
ALTER TABLE "avis_marches" ADD COLUMN     "numero_consultation" TEXT;

-- CreateTable
CREATE TABLE "lots" (
    "id" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "decp_uid" TEXT NOT NULL,
    "numero_lot" TEXT,
    "intitule" TEXT NOT NULL,
    "montant" DOUBLE PRECISION,
    "titulaire_nom" TEXT,
    "titulaire_siret" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lots_decp_uid_key" ON "lots"("decp_uid");

-- CreateIndex
CREATE INDEX "lots_operation_id_idx" ON "lots"("operation_id");

-- CreateIndex
CREATE INDEX "avis_marches_numero_consultation_idx" ON "avis_marches"("numero_consultation");

-- AddForeignKey
ALTER TABLE "lots" ADD CONSTRAINT "lots_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
