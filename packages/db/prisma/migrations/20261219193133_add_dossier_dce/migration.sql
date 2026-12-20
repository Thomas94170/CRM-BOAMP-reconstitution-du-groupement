-- CreateTable
CREATE TABLE "dossiers_dce" (
    "id" TEXT NOT NULL,
    "candidature_id" TEXT NOT NULL,
    "fichiers_json" JSONB NOT NULL DEFAULT '[]',
    "texte_extrait" TEXT,
    "analyse_json" JSONB,
    "statut_analyse" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "erreur_analyse" TEXT,
    "brouillon_memoire" TEXT,
    "rapport_verification_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dossiers_dce_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dossiers_dce_candidature_id_key" ON "dossiers_dce"("candidature_id");

-- AddForeignKey
ALTER TABLE "dossiers_dce" ADD CONSTRAINT "dossiers_dce_candidature_id_fkey" FOREIGN KEY ("candidature_id") REFERENCES "candidatures"("id") ON DELETE CASCADE ON UPDATE CASCADE;
