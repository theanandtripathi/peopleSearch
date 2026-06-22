-- CreateTable
CREATE TABLE "support_queries" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "email" VARCHAR(320) NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_queries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "support_queries_user_id_idx" ON "support_queries"("user_id");

-- AddForeignKey
ALTER TABLE "support_queries" ADD CONSTRAINT "support_queries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
