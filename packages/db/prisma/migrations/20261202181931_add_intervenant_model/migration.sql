-- CreateEnum
CREATE TYPE "RoleIntervenant" AS ENUM ('MANDATAIRE', 'COTRAITANT_ARCHI', 'BET', 'MOEX', 'ACHETEUR');

-- CreateEnum
CREATE TYPE "StatutVerification" AS ENUM ('VALIDE', 'A_VERIFIER');

-- CreateTable
CREATE TABLE "intervenants" (
    "id" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "lot_id" TEXT,
    "nom_societe" TEXT NOT NULL,
    "siret" TEXT,
    "role" "RoleIntervenant" NOT NULL,
    "confiance" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "statut_verification" "StatutVerification" NOT NULL DEFAULT 'VALIDE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "intervenants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "intervenants_operation_id_idx" ON "intervenants"("operation_id");

-- CreateIndex
CREATE INDEX "intervenants_role_idx" ON "intervenants"("role");

-- AddForeignKey
ALTER TABLE "intervenants" ADD CONSTRAINT "intervenants_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intervenants" ADD CONSTRAINT "intervenants_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
