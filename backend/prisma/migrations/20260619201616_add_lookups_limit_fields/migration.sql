-- AlterTable
ALTER TABLE "users" ADD COLUMN     "lookups_limit" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "lookups_remaining" INTEGER NOT NULL DEFAULT 5;
