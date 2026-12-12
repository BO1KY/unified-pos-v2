-- Customer types, branch-scoped staff/customers and payroll visibility.

CREATE TYPE "CustomerType" AS ENUM ('CASH', 'BANK', 'EFT', 'DEALER');
ALTER TYPE "PaymentLineMethod" ADD VALUE 'EFT';
ALTER TYPE "PaymentMethod" ADD VALUE 'EFT';

ALTER TABLE "customers" ADD COLUMN "customer_type" "CustomerType" NOT NULL DEFAULT 'CASH';
ALTER TABLE "customers" ADD COLUMN "branch_id" TEXT;
CREATE INDEX "customers_business_id_branch_id_idx" ON "customers"("business_id", "branch_id");
ALTER TABLE "customers" ADD CONSTRAINT "customers_branch_id_fkey"
    FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "employees" ADD COLUMN "branch_id" TEXT;
CREATE INDEX "employees_business_id_branch_id_idx" ON "employees"("business_id", "branch_id");

ALTER TABLE "businesses" ADD COLUMN "tax_inclusive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "payslips" ADD COLUMN "components" JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "products" ADD COLUMN "blocked" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "pos_shifts" ADD COLUMN "close_details" JSONB;
ALTER TABLE "employees" ADD CONSTRAINT "employees_branch_id_fkey"
    FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
