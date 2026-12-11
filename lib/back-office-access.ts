import type { Role } from "./auth";

// Page-level gate for the back office. The API enforces the real permissions on every
// request (lib/rbac.ts); this map only decides which workspaces a role may open, so a
// typed-in URL cannot show a module the role is not allowed to use.
// The longest matching prefix wins.

const MANAGERS: Role[] = ["ADMIN", "MANAGER"];
const EVERYONE: Role[] = ["ADMIN", "MANAGER", "CASHIER"];

type Rule = { prefix: string; roles: Role[] };

const RULES: Rule[] = [
  { prefix: "/app/back-office/overview", roles: EVERYONE },
  // Cashiers may reprint and open receipts; refunds and voids stay manager/admin only.
  { prefix: "/app/back-office/sales/receipts", roles: EVERYONE },
  { prefix: "/app/back-office/sales/shifts", roles: MANAGERS },
  // Cashiers may read the product catalogue; every stock change needs a manager.
  { prefix: "/app/back-office/inventory/products", roles: EVERYONE },
  { prefix: "/app/back-office/inventory", roles: MANAGERS },
  { prefix: "/app/back-office/purchasing", roles: MANAGERS },
  { prefix: "/app/back-office/customers", roles: MANAGERS },
  { prefix: "/app/back-office/crm", roles: MANAGERS },
  { prefix: "/app/back-office/accounting", roles: MANAGERS },
  { prefix: "/app/back-office/reports", roles: MANAGERS },
  { prefix: "/app/back-office/projects", roles: MANAGERS },
  // Everyone has their own attendance and leave; records and logins are managed.
  { prefix: "/app/back-office/staff/attendance", roles: EVERYONE },
  { prefix: "/app/back-office/staff/leave", roles: EVERYONE },
  { prefix: "/app/back-office/staff/directory", roles: MANAGERS },
  { prefix: "/app/back-office/staff/roles", roles: MANAGERS },
  { prefix: "/app/back-office/staff/accounts", roles: ["ADMIN"] },
  { prefix: "/app/back-office/staff", roles: EVERYONE },
  // SMTP status and test sends are administrator-only; managers still see the other settings.
  { prefix: "/app/back-office/settings/notifications", roles: ["ADMIN"] },
  { prefix: "/app/back-office/settings", roles: MANAGERS },
  { prefix: "/app/back-office", roles: EVERYONE },
];

const sorted = [...RULES].sort((a, b) => b.prefix.length - a.prefix.length);

const normalise = (pathname: string) => {
  const clean = pathname.split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean || "/app/back-office";
};

export function canAccessBackOfficePath(role: Role, pathname: string): boolean {
  const path = normalise(pathname);
  if (path === "/app/back-office") return true;
  const rule = sorted.find((r) => path === r.prefix || path.startsWith(`${r.prefix}/`));
  return rule ? rule.roles.includes(role) : false;
}
