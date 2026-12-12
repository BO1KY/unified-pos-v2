import type { AccessSubject, PermissionKey } from "./permissions";
import { hasPermission } from "./permissions";

// Page-level gate for the back office. The API enforces the real permissions on every
// request (lib/rbac.ts); this map decides which workspaces may be opened, so a typed-in
// URL cannot show a module the role is not allowed to use.

type Rule = { prefix: string; permissions: PermissionKey[]; headOffice?: boolean };

const RULES: Rule[] = [
  { prefix: "/app/back-office/overview", permissions: [] },
  { prefix: "/app/back-office/sales/receipts", permissions: ["sales.view"] },
  { prefix: "/app/back-office/sales/shifts", permissions: ["sales.shifts"] },
  { prefix: "/app/back-office/inventory/products", permissions: ["inventory.view"] },
  { prefix: "/app/back-office/inventory", permissions: ["inventory.manage"] },
  { prefix: "/app/back-office/purchasing", permissions: ["purchasing.manage"] },
  { prefix: "/app/back-office/customers", permissions: ["customers.manage"] },
  { prefix: "/app/back-office/crm", permissions: ["crm.manage"] },
  { prefix: "/app/back-office/accounting/payroll", permissions: ["accounting.payroll"], headOffice: true },
  { prefix: "/app/back-office/accounting", permissions: ["accounting.manage"] },
  { prefix: "/app/back-office/reports", permissions: ["reports.profit"] },
  { prefix: "/app/back-office/projects", permissions: ["projects.manage"] },
  { prefix: "/app/back-office/staff/attendance", permissions: [] },
  { prefix: "/app/back-office/staff/leave", permissions: [] },
  { prefix: "/app/back-office/staff/directory", permissions: ["staff.manage"] },
  { prefix: "/app/back-office/staff/roles", permissions: ["roles.manage"] },
  { prefix: "/app/back-office/staff/accounts", permissions: ["users.manage"] },
  { prefix: "/app/back-office/staff", permissions: [] },
  { prefix: "/app/back-office/settings/notifications", permissions: ["settings.email"] },
  { prefix: "/app/back-office/settings", permissions: ["settings.view", "settings.manage"] },
  { prefix: "/app/back-office", permissions: [] },
  { prefix: "/app/profile", permissions: [] },
  { prefix: "/app/pos", permissions: ["sales.view"] },
];

const sorted = [...RULES].sort((a, b) => b.prefix.length - a.prefix.length);

const normalise = (pathname: string) => {
  const clean = pathname.split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean || "/app/back-office";
};

export function canAccessBackOfficePath(subject: AccessSubject, pathname: string): boolean {
  const path = normalise(pathname);
  if (path === "/app/back-office") return true;
  const rule = sorted.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`));
  if (!rule) return false;
  if (rule.headOffice && (typeof subject === "string" || subject.isHeadOffice !== true)) return false;
  if (rule.permissions.length === 0) return true;
  return rule.permissions.some((permission) => hasPermission(subject, permission));
}
