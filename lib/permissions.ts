import type { Role } from "./auth";

export const PERMISSIONS = [
  { key: "sales.view", label: "Use the till and view receipts", group: "Sales" },
  { key: "sales.shifts", label: "Open and close shifts, cash-up", group: "Sales" },
  { key: "sales.view_variance", label: "See cash-up variance", group: "Sales" },
  { key: "sales.refund", label: "Refund or void a completed sale", group: "Sales" },
  { key: "inventory.view", label: "View products and stock", group: "Inventory" },
  { key: "inventory.products", label: "Create and edit products, categories and prices", group: "Inventory" },
  { key: "inventory.manage", label: "Adjust stock, run stocktakes and transfer stock", group: "Inventory" },
  { key: "purchasing.manage", label: "Raise and receive purchase orders", group: "Purchasing" },
  { key: "customers.manage", label: "Manage customers and credit", group: "Customers" },
  { key: "crm.manage", label: "Manage the CRM pipeline", group: "Customers" },
  { key: "accounting.manage", label: "Post journal entries and view financial reports", group: "Accounting" },
  { key: "accounting.payroll", label: "Calculate salaries and create payslips", group: "Accounting" },
  { key: "reports.profit", label: "See cost prices and profit reports", group: "Reports" },
  { key: "projects.manage", label: "Manage projects and tasks", group: "Projects" },
  { key: "staff.manage", label: "Manage employee records and approve leave", group: "Staff" },
  { key: "users.manage", label: "Create and edit user accounts", group: "Administration" },
  { key: "roles.manage", label: "Create and edit roles and permissions", group: "Administration" },
  { key: "settings.view", label: "Open business settings", group: "Settings" },
  { key: "settings.manage", label: "Change business-wide settings", group: "Settings" },
  { key: "settings.email", label: "Manage email and integrations", group: "Settings" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const ALL_PERMISSIONS: PermissionKey[] = PERMISSIONS.map((p) => p.key);

// Built-in roles keep their previous behaviour. A custom role replaces this list entirely.
export const DEFAULT_ROLE_PERMISSIONS: Record<Role, PermissionKey[]> = {
  ADMIN: [...ALL_PERMISSIONS],
  MANAGER: [
    "sales.view",
    "sales.shifts",
    "sales.view_variance",
    "sales.refund",
    "inventory.view",
    "inventory.products",
    "inventory.manage",
    "purchasing.manage",
    "customers.manage",
    "crm.manage",
    "accounting.manage",
    "reports.profit",
    "projects.manage",
    "staff.manage",
    "settings.view",
  ],
  CASHIER: ["sales.view", "inventory.view"],
};

const VALID = new Set<string>(ALL_PERMISSIONS);

export function isPermission(value: string): value is PermissionKey {
  return VALID.has(value);
}

export type AccessSubject = Role | { role: Role; permissions?: string[] | null; isHeadOffice?: boolean | null };

export function effectivePermissions(
  role: Role,
  customPermissions?: string[] | null,
): PermissionKey[] {
  if (role === "ADMIN") return [...ALL_PERMISSIONS];
  if (Array.isArray(customPermissions)) return customPermissions.filter(isPermission);
  return DEFAULT_ROLE_PERMISSIONS[role];
}

export function hasPermission(subject: AccessSubject, permission: PermissionKey): boolean {
  if (typeof subject === "string") {
    return effectivePermissions(subject).includes(permission);
  }
  if (subject.role === "ADMIN") return true;
  return effectivePermissions(subject.role, subject.permissions).includes(permission);
}

export function hasAnyPermission(subject: AccessSubject, permissions: PermissionKey[]): boolean {
  return permissions.some((permission) => hasPermission(subject, permission));
}
