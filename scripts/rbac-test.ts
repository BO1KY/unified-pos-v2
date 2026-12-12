import { assert } from "node:console";
import { can } from "../lib/rbac";
import { DEFAULT_ROLE_PERMISSIONS, hasPermission, type AccessSubject } from "../lib/permissions";
import { canAccessBackOfficePath } from "../lib/back-office-access";

let failures = 0;
function check(condition: boolean, message: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${message}`);
  }
}

// Built-in roles keep expected coarse access.
check(DEFAULT_ROLE_PERMISSIONS.ADMIN.includes("users.manage"), "Admin can manage users");
check(!DEFAULT_ROLE_PERMISSIONS.MANAGER.includes("users.manage"), "Manager cannot manage users");
check(!DEFAULT_ROLE_PERMISSIONS.CASHIER.includes("sales.shifts"), "Cashier cannot manage shifts");
check(DEFAULT_ROLE_PERMISSIONS.CASHIER.includes("sales.view"), "Cashier can use the till");

// Custom roles replace base defaults entirely.
const accountant: AccessSubject = { role: "CASHIER", permissions: ["accounting.payroll"], isHeadOffice: true };
check(hasPermission(accountant, "accounting.payroll"), "Custom accountant can run payroll");
check(!hasPermission(accountant, "accounting.manage"), "Custom accountant cannot post journals by default");
check(!hasPermission(accountant, "users.manage"), "Custom accountant cannot manage users");

const driver: AccessSubject = { role: "CASHIER", permissions: ["sales.view"] };
check(hasPermission(driver, "sales.view"), "Custom driver can use the till");
check(!hasPermission(driver, "sales.shifts"), "Custom driver cannot close shifts");

const noPermissions: AccessSubject = { role: "CASHIER", permissions: [] };
check(!hasPermission(noPermissions, "sales.view"), "Custom role with no permissions cannot use the till");

// Page gates follow permissions, not just the base role enum.
check(canAccessBackOfficePath(accountant, "/app/back-office/accounting/payroll"), "Accountant can open payroll");
check(!canAccessBackOfficePath(accountant, "/app/back-office/accounting/journal"), "Accountant cannot open journals without permission");
check(canAccessBackOfficePath(driver, "/app/back-office/sales/receipts"), "Driver can open receipts");
check(!canAccessBackOfficePath(driver, "/app/back-office/inventory/adjustments"), "Driver cannot adjust stock");

// rbac helpers accept a subject with permissions.
check(!can.usePos(accountant), "Accountant cannot use POS unless sales.view is granted");
check(!can.usePos(noPermissions), "No-permission role cannot use POS");

if (failures > 0) {
  console.error(`\nRBAC test failed: ${failures} check(s)`);
  process.exit(1);
}
console.log("RBAC permission tests OK.");
