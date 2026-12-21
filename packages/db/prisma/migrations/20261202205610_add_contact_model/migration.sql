-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "operation_id" TEXT NOT NULL,
    "agence_locale_id" TEXT,
    "nom_complet" TEXT NOT NULL,
    "poste" TEXT,
    "email" TEXT,
    "telephone" TEXT,
    "linkedin_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contacts_operation_id_idx" ON "contacts"("operation_id");

-- CreateIndex
CREATE INDEX "contacts_agence_locale_id_idx" ON "contacts"("agence_locale_id");

-- CreateIndex
CREATE INDEX "contacts_linkedin_url_idx" ON "contacts"("linkedin_url");

-- CreateIndex
CREATE INDEX "contacts_email_idx" ON "contacts"("email");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operations_btp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_agence_locale_id_fkey" FOREIGN KEY ("agence_locale_id") REFERENCES "agences_locales"("id") ON DELETE SET NULL ON UPDATE CASCADE;
