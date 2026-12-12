ALTER TYPE "PayslipStatus" ADD VALUE IF NOT EXISTS 'FINALIZED';
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';

ALTER TABLE "branches" ADD COLUMN "email" TEXT;
ALTER TABLE "branches" ADD COLUMN "contact_name" TEXT;
ALTER TABLE "branches" ADD COLUMN "manager_name" TEXT;
ALTER TABLE "branches" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "branches" ADD COLUMN "is_head_office" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "branches" ADD COLUMN "settings" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "branches" ADD COLUMN "modules" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "branches" ADD COLUMN "template_id" TEXT;

CREATE TABLE "branch_templates" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "settings" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "modules" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "branch_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "audit_events" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "branch_id" TEXT,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "reason" TEXT,
    "details" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "payslips" ADD COLUMN "branch_id" TEXT;
ALTER TABLE "payslips" ADD COLUMN "approved_at" TIMESTAMP(3);
ALTER TABLE "payslips" ADD COLUMN "approved_by_id" TEXT;

ALTER TABLE "stock_transfer_lines" ADD COLUMN "quantity_received" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "stock_transfer_lines" ADD COLUMN "discrepancy" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "stock_transfer_lines" ADD COLUMN "discrepancy_reason" TEXT;

UPDATE "branches" b
SET "is_head_office" = true
WHERE b."id" IN (
    SELECT DISTINCT ON (b2."business_id") b2."id"
    FROM "branches" b2
    ORDER BY b2."business_id", b2."created_at" ASC, b2."id" ASC
)
AND NOT EXISTS (
    SELECT 1 FROM "branches" h
    WHERE h."business_id" = b."business_id" AND h."is_head_office" = true
);

UPDATE "payslips" p
SET "branch_id" = e."branch_id"
FROM "employees" e
WHERE p."employee_id" = e."id" AND p."branch_id" IS NULL;

UPDATE "payslips" p
SET "branch_id" = (
    SELECT b."id"
    FROM "branches" b
    WHERE b."business_id" = p."business_id" AND b."is_head_office" = true
    ORDER BY b."created_at" ASC, b."id" ASC
    LIMIT 1
)
WHERE p."branch_id" IS NULL;

UPDATE "stock_transfer_lines" l
SET "quantity_received" = l."quantity"
FROM "stock_transfers" t
WHERE t."id" = l."transfer_id" AND t."status" = 'RECEIVED';

CREATE UNIQUE INDEX "branches_one_head_office_per_business" ON "branches"("business_id") WHERE "is_head_office" = true;
CREATE UNIQUE INDEX "branch_templates_business_id_name_key" ON "branch_templates"("business_id", "name");
CREATE INDEX "branch_templates_business_id_idx" ON "branch_templates"("business_id");
CREATE INDEX "branches_business_id_is_active_idx" ON "branches"("business_id", "is_active");
CREATE INDEX "audit_events_business_id_created_at_idx" ON "audit_events"("business_id", "created_at");
CREATE INDEX "audit_events_business_id_branch_id_created_at_idx" ON "audit_events"("business_id", "branch_id", "created_at");
CREATE INDEX "payslips_branch_id_idx" ON "payslips"("branch_id");

ALTER TABLE "branches" ADD CONSTRAINT "branches_template_id_fkey"
    FOREIGN KEY ("template_id") REFERENCES "branch_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "branch_templates" ADD CONSTRAINT "branch_templates_business_id_fkey"
    FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_business_id_fkey"
    FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_branch_id_fkey"
    FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_branch_id_fkey"
    FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_approved_by_id_fkey"
    FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
