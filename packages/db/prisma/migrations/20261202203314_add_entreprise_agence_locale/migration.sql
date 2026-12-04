-- AlterTable
ALTER TABLE "intervenants" ADD COLUMN     "agence_locale_id" TEXT,
ADD COLUMN     "distance_km" DOUBLE PRECISION,
ADD COLUMN     "is_siege_par_defaut" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "entreprises" (
    "id" TEXT NOT NULL,
    "siren" TEXT NOT NULL,
    "nom_complet" TEXT NOT NULL,
    "naf" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entreprises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agences_locales" (
    "id" TEXT NOT NULL,
    "entreprise_id" TEXT NOT NULL,
    "siret" TEXT NOT NULL,
    "nom_commercial" TEXT,
    "adresse" TEXT,
    "code_postal" TEXT,
    "commune" TEXT,
    "code_departement" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "etat_administratif" TEXT NOT NULL DEFAULT 'A',
    "est_siege" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agences_locales_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "entreprises_siren_key" ON "entreprises"("siren");

-- CreateIndex
CREATE UNIQUE INDEX "agences_locales_siret_key" ON "agences_locales"("siret");

-- CreateIndex
CREATE INDEX "agences_locales_entreprise_id_idx" ON "agences_locales"("entreprise_id");

-- CreateIndex
CREATE INDEX "agences_locales_code_departement_idx" ON "agences_locales"("code_departement");

-- CreateIndex
CREATE INDEX "intervenants_agence_locale_id_idx" ON "intervenants"("agence_locale_id");

-- AddForeignKey
ALTER TABLE "intervenants" ADD CONSTRAINT "intervenants_agence_locale_id_fkey" FOREIGN KEY ("agence_locale_id") REFERENCES "agences_locales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agences_locales" ADD CONSTRAINT "agences_locales_entreprise_id_fkey" FOREIGN KEY ("entreprise_id") REFERENCES "entreprises"("id") ON DELETE CASCADE ON UPDATE CASCADE;
