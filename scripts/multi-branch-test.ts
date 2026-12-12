import { canAccessBranch, isHeadOffice, requireBranchAccess, resolveReadBranchScope } from "../lib/branch-scope";
import { can } from "../lib/rbac";
import { calculateComponentAmount, summarizeComponents, type PayslipComponent } from "../lib/payroll";

let failures = 0;
function check(condition: boolean, message: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${message}`);
  }
}

const branchA = { sub: "a", businessId: "org", branchId: "a", isHeadOffice: false, role: "ADMIN" as const, permissions: [] };
const branchB = { ...branchA, sub: "b", branchId: "b" };
const headOffice = { ...branchA, sub: "h", branchId: "h", isHeadOffice: true };

check(!isHeadOffice(branchA), "Ordinary administrators are not head-office scope merely by role");
check(!canAccessBranch(branchA, "b"), "Branch A cannot access Branch B");
check(canAccessBranch(headOffice, "b"), "Head Office can access Branch B");
check(resolveReadBranchScope(branchA, "b").branchId === "a", "Branch users cannot inject another branch filter");
check(resolveReadBranchScope(headOffice, "all").branchId === undefined, "Head Office can request consolidated scope");
check(resolveReadBranchScope(headOffice, "b").branchId === "b", "Head Office can drill into one branch");
check(branchB.branchId === "b", "Branch B retains independent context");

let rejected = false;
try { requireBranchAccess(branchA, "b"); } catch { rejected = true; }
check(rejected, "Cross-branch access throws");

const branchManager = { role: "MANAGER" as const, permissions: ["accounting.payroll"], isHeadOffice: false, businessId: "org", branchId: "a" };
const centralAccountant = { ...branchManager, isHeadOffice: true };
check(!can.manageCentralPayroll(branchManager), "Branch payroll permission does not grant organization-wide payroll");
check(can.manageCentralPayroll(centralAccountant), "Authorized Head Office payroll user can process all branches");

const percentage: PayslipComponent = { name: "Commission", kind: "EARNING", calculation: "PERCENTAGE", percentage: 5, salesScope: "BRANCH", outputAmount: 500 };
check(calculateComponentAmount(percentage, 10_000) === 500, "Branch-scoped percentage earnings use selected source totals");
const totals = summarizeComponents([
  { name: "Basic", kind: "EARNING", calculation: "FIXED", amount: 100_000, outputAmount: 100_000 },
  percentage,
  { name: "Tax", kind: "DEDUCTION", calculation: "FIXED", amount: 10_000, outputAmount: 10_000 },
]);
check(totals.grossPay === 100_500 && totals.deductions === 10_000 && totals.netPay === 90_500, "Payroll components reconcile to gross, deductions and net");

if (failures > 0) {
  console.error(`Multi-branch tests failed: ${failures}`);
  process.exit(1);
}
console.log("Multi-branch unit tests OK.");
