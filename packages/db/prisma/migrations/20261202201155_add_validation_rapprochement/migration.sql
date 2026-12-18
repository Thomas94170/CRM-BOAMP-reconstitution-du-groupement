-- CreateEnum
CREATE TYPE "StatutRapprochement" AS ENUM ('EN_ATTENTE_VALIDATION', 'VALIDEE', 'REJETEE');

-- AlterTable
ALTER TABLE "intervenants" ADD COLUMN     "verrouille_manuel" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "rapprochements_candidats" (
    "id" TEXT NOT NULL,
    "source_operation_id" TEXT NOT NULL,
    "target_operation_id" TEXT NOT NULL,
    "score_hybride" DOUBLE PRECISION NOT NULL,
    "score_trgm" DOUBLE PRECISION NOT NULL,
    "score_vector" DOUBLE PRECISION,
    "statut" "StatutRapprochement" NOT NULL DEFAULT 'EN_ATTENTE_VALIDATION',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rapprochements_candidats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rapprochements_candidats_statut_idx" ON "rapprochements_candidats"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "rapprochements_candidats_source_operation_id_target_operati_key" ON "rapprochements_candidats"("source_operation_id", "target_operation_id");

-- AddForeignKey
ALTER TABLE "rapprochements_candidats" ADD CONSTRAINT "rapprochements_candidats_source_operation_id_fkey" FOREIGN KEY ("source_operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rapprochements_candidats" ADD CONSTRAINT "rapprochements_candidats_target_operation_id_fkey" FOREIGN KEY ("target_operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
