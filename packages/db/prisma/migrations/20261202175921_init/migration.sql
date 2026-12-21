-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "StadeOperation" AS ENUM ('CONCOURS', 'MOE_ATTRIBUE', 'MOEX_ATTRIBUE', 'TRAVAUX_ATTRIBUES', 'CONCEPTION_REALISATION');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'ADMIN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_first_connexion" BOOLEAN NOT NULL DEFAULT false,
    "reset_token_hash" TEXT,
    "reset_token_expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operations_btp" (
    "id" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "nom_acheteur" TEXT NOT NULL,
    "siret_acheteur" TEXT,
    "code_departement" TEXT,
    "lieu_execution" TEXT,
    "stade" "StadeOperation" NOT NULL DEFAULT 'MOE_ATTRIBUE',
    "montant_total" DOUBLE PRECISION,
    "eligible_5m" BOOLEAN NOT NULL DEFAULT false,
    "date_notification" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "operations_btp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avis_marches" (
    "id" TEXT NOT NULL,
    "idweb" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "cpv" TEXT[],
    "nom_acheteur" TEXT NOT NULL,
    "siret_acheteur" TEXT,
    "code_departement" TEXT,
    "lieu_execution" TEXT,
    "date_publication" TIMESTAMP(3) NOT NULL,
    "montant" DOUBLE PRECISION,
    "donnees_raw" JSONB NOT NULL,
    "embedding" vector(1536),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avis_marches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "operations_btp_code_departement_idx" ON "operations_btp"("code_departement");

-- CreateIndex
CREATE INDEX "operations_btp_stade_idx" ON "operations_btp"("stade");

-- CreateIndex
CREATE INDEX "operations_btp_eligible_5m_idx" ON "operations_btp"("eligible_5m");

-- CreateIndex
CREATE INDEX "operations_btp_siret_acheteur_idx" ON "operations_btp"("siret_acheteur");

-- CreateIndex
CREATE UNIQUE INDEX "avis_marches_idweb_key" ON "avis_marches"("idweb");

-- CreateIndex
CREATE INDEX "avis_marches_operation_id_idx" ON "avis_marches"("operation_id");

-- CreateIndex
CREATE INDEX "avis_marches_nature_idx" ON "avis_marches"("nature");

-- CreateIndex
CREATE INDEX "avis_marches_date_publication_idx" ON "avis_marches"("date_publication");

-- CreateIndex
CREATE INDEX "avis_marches_siret_acheteur_idx" ON "avis_marches"("siret_acheteur");

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis_marches" ADD CONSTRAINT "avis_marches_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;
