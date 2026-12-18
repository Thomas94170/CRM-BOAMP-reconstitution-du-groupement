-- CreateTable
CREATE TABLE "profils_activite" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "siren" TEXT,
    "siret" TEXT,
    "raison_sociale" TEXT,
    "code_naf" TEXT,
    "adresse_siege" TEXT,
    "code_postal" TEXT,
    "commune" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "corps_etat" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "departements" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rayon_km" INTEGER,
    "budget_min" INTEGER,
    "budget_max" INTEGER,
    "surface_min_m2" INTEGER,
    "mots_cles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "qualifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "watchlist_id" TEXT,
    "onboarding_complete" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profils_activite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profils_activite_user_id_key" ON "profils_activite"("user_id");

-- AddForeignKey
ALTER TABLE "profils_activite" ADD CONSTRAINT "profils_activite_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
