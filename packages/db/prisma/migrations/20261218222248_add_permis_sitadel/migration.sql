-- CreateTable
CREATE TABLE "permis_sitadel" (
    "id" TEXT NOT NULL,
    "num_dau" TEXT NOT NULL,
    "type_dau" TEXT NOT NULL,
    "etat_dau" INTEGER,
    "statut" TEXT NOT NULL,
    "nature_projet" TEXT NOT NULL,
    "surface_creee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "nb_logements" INTEGER NOT NULL DEFAULT 0,
    "code_departement" TEXT NOT NULL,
    "departement" TEXT,
    "code_commune" TEXT,
    "commune" TEXT,
    "code_postal" TEXT,
    "adresse" TEXT,
    "siren_demandeur" TEXT,
    "denomination_demandeur" TEXT,
    "date_depot" TIMESTAMP(3),
    "date_autorisation" TIMESTAMP(3),
    "annee_depot" INTEGER,
    "donnees_brutes" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "permis_sitadel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "permis_sitadel_num_dau_key" ON "permis_sitadel"("num_dau");

-- CreateIndex
CREATE INDEX "permis_sitadel_code_departement_idx" ON "permis_sitadel"("code_departement");

-- CreateIndex
CREATE INDEX "permis_sitadel_statut_idx" ON "permis_sitadel"("statut");

-- CreateIndex
CREATE INDEX "permis_sitadel_nature_projet_idx" ON "permis_sitadel"("nature_projet");

-- CreateIndex
CREATE INDEX "permis_sitadel_surface_creee_idx" ON "permis_sitadel"("surface_creee");

-- CreateIndex
CREATE INDEX "permis_sitadel_date_depot_idx" ON "permis_sitadel"("date_depot");
