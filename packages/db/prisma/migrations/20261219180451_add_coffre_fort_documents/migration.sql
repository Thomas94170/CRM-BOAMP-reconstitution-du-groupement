-- CreateEnum
CREATE TYPE "CategorieDocument" AS ENUM ('KBIS', 'URSSAF', 'ATTESTATION_FISCALE', 'ASSURANCE_DECENNALE', 'QUALIFICATION', 'CV_MOYENS', 'AUTRE');

-- CreateTable
CREATE TABLE "documents_entreprise" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "categorie" "CategorieDocument" NOT NULL,
    "titre" TEXT NOT NULL,
    "nom_fichier" TEXT NOT NULL,
    "chemin_stockage" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "taille_octets" INTEGER NOT NULL,
    "date_emission" TIMESTAMP(3),
    "date_validite" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_entreprise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "references_chantier" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "maitre_ouvrage" TEXT NOT NULL,
    "montant" INTEGER,
    "annee" INTEGER,
    "corps_etat" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "references_chantier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "documents_entreprise_user_id_categorie_idx" ON "documents_entreprise"("user_id", "categorie");

-- CreateIndex
CREATE INDEX "references_chantier_user_id_idx" ON "references_chantier"("user_id");

-- AddForeignKey
ALTER TABLE "documents_entreprise" ADD CONSTRAINT "documents_entreprise_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "references_chantier" ADD CONSTRAINT "references_chantier_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
