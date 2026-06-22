-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('GOOGLE', 'EMAIL');

-- CreateEnum
CREATE TYPE "UserPlan" AS ENUM ('FREE', 'PRO', 'TEAM', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "Seniority" AS ENUM ('C_SUITE', 'VP', 'DIRECTOR', 'MANAGER', 'SENIOR', 'MID', 'ENTRY');

-- CreateEnum
CREATE TYPE "EmploymentStatus" AS ENUM ('ACTIVE', 'DEPARTED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "DataProvider" AS ENUM ('APOLLO', 'CLEARBIT', 'HUNTER', 'PEOPLEDATALABS', 'MANUAL');

-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('LIGHT', 'DARK', 'SYSTEM');

-- CreateEnum
CREATE TYPE "SidebarPosition" AS ENUM ('LEFT', 'RIGHT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "password" VARCHAR(255),
    "full_name" VARCHAR(255) NOT NULL,
    "avatar_url" VARCHAR(2048),
    "auth_provider" "AuthProvider" NOT NULL DEFAULT 'EMAIL',
    "google_id" VARCHAR(255),
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(3),
    "job_title" VARCHAR(255),
    "company_name" VARCHAR(255),
    "linkedin_url" VARCHAR(2048),
    "timezone" VARCHAR(100) NOT NULL DEFAULT 'UTC',
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "industry" VARCHAR(100),
    "plan" "UserPlan" NOT NULL DEFAULT 'FREE',
    "plan_expires_at" TIMESTAMP(3),
    "stripe_customer_id" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" VARCHAR(500) NOT NULL,
    "domain" VARCHAR(255) NOT NULL,
    "normalized_domain" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "logo_url" VARCHAR(2048),
    "industry" VARCHAR(200),
    "sub_industry" VARCHAR(200),
    "type" VARCHAR(50),
    "sic_code" VARCHAR(10),
    "naics_code" VARCHAR(10),
    "keywords" TEXT[],
    "tech_stack" TEXT[],
    "employee_count" INTEGER,
    "employee_range" VARCHAR(50),
    "revenue" BIGINT,
    "revenue_range" VARCHAR(50),
    "founded_year" INTEGER,
    "hq_city" VARCHAR(200),
    "hq_state" VARCHAR(200),
    "hq_country" VARCHAR(100),
    "hq_lat" DECIMAL(9,6),
    "hq_lng" DECIMAL(9,6),
    "website_url" VARCHAR(2048),
    "linkedin_url" VARCHAR(2048),
    "twitter_handle" VARCHAR(255),
    "crunchbase_url" VARCHAR(2048),
    "github_url" VARCHAR(2048),
    "funding_stage" VARCHAR(100),
    "total_funding" BIGINT,
    "last_funding_date" DATE,
    "last_funding_round" VARCHAR(100),
    "investors" TEXT[],
    "ipo_status" VARCHAR(50),
    "stock_symbol" VARCHAR(20),
    "provider" "DataProvider" NOT NULL DEFAULT 'APOLLO',
    "provider_company_id" VARCHAR(255),
    "raw_provider_data" JSONB,
    "cached_at" TIMESTAMP(3),
    "cache_ttl_days" INTEGER NOT NULL DEFAULT 7,
    "search_count" INTEGER NOT NULL DEFAULT 0,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "data_quality_score" DECIMAL(3,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacts" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "current_company_name" VARCHAR(500),
    "first_name" VARCHAR(255),
    "last_name" VARCHAR(255),
    "full_name" VARCHAR(500),
    "title" VARCHAR(500),
    "headline" TEXT,
    "department" VARCHAR(200),
    "department_category" VARCHAR(100),
    "seniority" "Seniority",
    "employment_status" "EmploymentStatus" NOT NULL DEFAULT 'UNKNOWN',
    "start_date" DATE,
    "end_date" DATE,
    "years_at_company" DECIMAL(4,1),
    "total_years_experience" INTEGER,
    "email_primary" VARCHAR(500),
    "email_work" VARCHAR(500),
    "email_personal" VARCHAR(500),
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(3),
    "email_verification_score" DECIMAL(4,3),
    "phone_primary" VARCHAR(50),
    "phone_direct" VARCHAR(50),
    "phone_mobile" VARCHAR(50),
    "phone_hq" VARCHAR(50),
    "linkedin_url" VARCHAR(2048),
    "linkedin_id" VARCHAR(255),
    "github_username" VARCHAR(255),
    "twitter_handle" VARCHAR(255),
    "website_url" VARCHAR(2048),
    "city" VARCHAR(200),
    "state" VARCHAR(200),
    "country" VARCHAR(100),
    "country_code" CHAR(2),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "timezone" VARCHAR(100),
    "is_remote" BOOLEAN,
    "photo_url" VARCHAR(2048),
    "bio" TEXT,
    "languages" TEXT[],
    "skills" TEXT[],
    "notable_past_companies" TEXT[],
    "provider" "DataProvider" NOT NULL DEFAULT 'APOLLO',
    "provider_contact_id" VARCHAR(255),
    "raw_provider_data" JSONB,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "confidence_score" DECIMAL(3,2),
    "cached_at" TIMESTAMP(3),
    "cache_ttl_days" INTEGER NOT NULL DEFAULT 30,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "notes" TEXT,
    "tags" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "user_id" UUID NOT NULL,
    "theme" "Theme" NOT NULL DEFAULT 'SYSTEM',
    "sidebar_position" "SidebarPosition" NOT NULL DEFAULT 'RIGHT',
    "sidebar_width" INTEGER NOT NULL DEFAULT 380,
    "default_panel" VARCHAR(50) NOT NULL DEFAULT 'contacts',
    "auto_detect" BOOLEAN NOT NULL DEFAULT true,
    "keyboard_shortcut" VARCHAR(50),
    "default_departments" TEXT[],
    "default_seniorities" TEXT[],
    "default_countries" TEXT[],
    "default_sort" VARCHAR(50) NOT NULL DEFAULT 'relevance',
    "notify_contact_update" BOOLEAN NOT NULL DEFAULT true,
    "notify_company_update" BOOLEAN NOT NULL DEFAULT true,
    "notify_browser" BOOLEAN NOT NULL DEFAULT false,
    "email_digest_freq" VARCHAR(20) NOT NULL DEFAULT 'never',
    "analytics_opt_out" BOOLEAN NOT NULL DEFAULT false,
    "search_history_track" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_stripe_customer_id_key" ON "users"("stripe_customer_id");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_google_id_idx" ON "users"("google_id");

-- CreateIndex
CREATE INDEX "users_stripe_customer_id_idx" ON "users"("stripe_customer_id");

-- CreateIndex
CREATE INDEX "users_plan_idx" ON "users"("plan");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "companies_domain_key" ON "companies"("domain");

-- CreateIndex
CREATE INDEX "companies_domain_idx" ON "companies"("domain");

-- CreateIndex
CREATE INDEX "companies_normalized_domain_idx" ON "companies"("normalized_domain");

-- CreateIndex
CREATE INDEX "companies_industry_idx" ON "companies"("industry");

-- CreateIndex
CREATE INDEX "companies_hq_country_idx" ON "companies"("hq_country");

-- CreateIndex
CREATE INDEX "companies_cached_at_idx" ON "companies"("cached_at");

-- CreateIndex
CREATE INDEX "companies_search_count_idx" ON "companies"("search_count");

-- CreateIndex
CREATE INDEX "companies_deleted_at_idx" ON "companies"("deleted_at");

-- CreateIndex
CREATE INDEX "companies_provider_provider_company_id_idx" ON "companies"("provider", "provider_company_id");

-- CreateIndex
CREATE INDEX "contacts_company_id_idx" ON "contacts"("company_id");

-- CreateIndex
CREATE INDEX "contacts_company_id_department_category_idx" ON "contacts"("company_id", "department_category");

-- CreateIndex
CREATE INDEX "contacts_company_id_seniority_idx" ON "contacts"("company_id", "seniority");

-- CreateIndex
CREATE INDEX "contacts_company_id_department_category_seniority_idx" ON "contacts"("company_id", "department_category", "seniority");

-- CreateIndex
CREATE INDEX "contacts_country_code_idx" ON "contacts"("country_code");

-- CreateIndex
CREATE INDEX "contacts_email_verified_idx" ON "contacts"("email_verified");

-- CreateIndex
CREATE INDEX "contacts_employment_status_idx" ON "contacts"("employment_status");

-- CreateIndex
CREATE INDEX "contacts_cached_at_idx" ON "contacts"("cached_at");

-- CreateIndex
CREATE INDEX "contacts_provider_provider_contact_id_idx" ON "contacts"("provider", "provider_contact_id");

-- CreateIndex
CREATE INDEX "contacts_deleted_at_idx" ON "contacts"("deleted_at");

-- CreateIndex
CREATE INDEX "favorites_user_id_idx" ON "favorites"("user_id");

-- CreateIndex
CREATE INDEX "favorites_user_id_company_id_idx" ON "favorites"("user_id", "company_id");

-- CreateIndex
CREATE INDEX "favorites_contact_id_idx" ON "favorites"("contact_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_contact_id_key" ON "favorites"("user_id", "contact_id");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
