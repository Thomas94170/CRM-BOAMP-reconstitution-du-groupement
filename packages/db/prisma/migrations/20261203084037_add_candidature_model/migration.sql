-- CreateEnum
CREATE TYPE "StatutCandidature" AS ENUM ('A_ETUDIER', 'EN_CHIFFRAGE', 'DEPOSEE', 'ABANDONNEE');

-- CreateTable
CREATE TABLE "candidatures" (
    "id" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "statut" "StatutCandidature" NOT NULL DEFAULT 'A_ETUDIER',
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidatures_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "candidatures_operation_id_key" ON "candidatures"("operation_id");

-- CreateIndex
CREATE INDEX "candidatures_statut_idx" ON "candidatures"("statut");

-- AddForeignKey
ALTER TABLE "candidatures" ADD CONSTRAINT "candidatures_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
