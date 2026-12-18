-- CreateTable
CREATE TABLE "biens_dpe_ademe" (
    "id" TEXT NOT NULL,
    "numero_dpe" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "etiquette_dpe" TEXT NOT NULL,
    "etiquette_ges" TEXT,
    "type_batiment" TEXT,
    "secteur_activite" TEXT,
    "surface" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "annee_construction" INTEGER,
    "energie_chauffage" TEXT,
    "conso_kwh_ep_m2_an" DOUBLE PRECISION,
    "code_departement" TEXT NOT NULL,
    "code_postal" TEXT,
    "commune" TEXT,
    "adresse" TEXT,
    "date_etablissement" TIMESTAMP(3),
    "donnees_brutes" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "biens_dpe_ademe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "biens_dpe_ademe_numero_dpe_key" ON "biens_dpe_ademe"("numero_dpe");

-- CreateIndex
CREATE INDEX "biens_dpe_ademe_code_departement_idx" ON "biens_dpe_ademe"("code_departement");

-- CreateIndex
CREATE INDEX "biens_dpe_ademe_etiquette_dpe_idx" ON "biens_dpe_ademe"("etiquette_dpe");

-- CreateIndex
CREATE INDEX "biens_dpe_ademe_categorie_idx" ON "biens_dpe_ademe"("categorie");

-- CreateIndex
CREATE INDEX "biens_dpe_ademe_surface_idx" ON "biens_dpe_ademe"("surface");

-- CreateIndex
CREATE INDEX "biens_dpe_ademe_energie_chauffage_idx" ON "biens_dpe_ademe"("energie_chauffage");
