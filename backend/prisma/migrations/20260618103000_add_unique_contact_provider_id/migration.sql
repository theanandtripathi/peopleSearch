-- Migration: add_unique_contact_provider_id
-- Converts the existing index on (provider, provider_contact_id) into a
-- UNIQUE constraint so Prisma can use it as an upsert WHERE key.

-- DropIndex
DROP INDEX "contacts_provider_provider_contact_id_idx";

-- CreateIndex
CREATE UNIQUE INDEX "contacts_provider_provider_contact_id_key" ON "contacts"("provider", "provider_contact_id");
