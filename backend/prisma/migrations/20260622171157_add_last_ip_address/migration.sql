-- AlterTable
ALTER TABLE "users" ADD COLUMN     "last_ip_address" VARCHAR(45);

-- CreateIndex
CREATE INDEX "users_last_ip_address_idx" ON "users"("last_ip_address");
