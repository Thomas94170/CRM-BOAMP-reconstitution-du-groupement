-- AlterTable
ALTER TABLE "avis_marches" ADD COLUMN     "annonce_lie" TEXT,
ADD COLUMN     "date_limite_reponse" TIMESTAMP(3),
ADD COLUMN     "famille" TEXT,
ADD COLUMN     "url_avis" TEXT;

-- AlterTable
ALTER TABLE "operations_btp" ADD COLUMN     "caracteristiques" TEXT,
ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "contact_fonction" TEXT,
ADD COLUMN     "contact_nom" TEXT,
ADD COLUMN     "contact_telephone" TEXT,
ADD COLUMN     "date_debut_prestation" TIMESTAMP(3),
ADD COLUMN     "date_fin_diffusion" TIMESTAMP(3),
ADD COLUMN     "date_limite_reponse" TIMESTAMP(3),
ADD COLUMN     "descripteur_libelles" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "duree_mois" INTEGER,
ADD COLUMN     "famille" TEXT,
ADD COLUMN     "famille_libelle" TEXT,
ADD COLUMN     "procedure_libelle" TEXT,
ADD COLUMN     "type_procedure" TEXT,
ADD COLUMN     "url_avis" TEXT,
ADD COLUMN     "url_profil_acheteur" TEXT;
