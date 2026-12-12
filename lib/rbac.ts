import { isHeadOffice, type BranchScopeSession } from "./branch-scope";
import { hasPermission, type AccessSubject, type PermissionKey } from "./permissions";



const check = (subject: AccessSubject, permission: PermissionKey) =>
  hasPermission(subject, permission);

// Central permission map. Routes call these instead of comparing roles inline,
// so the policy lives in one place. A custom role is evaluated from its permission list.
export const can = {
  seeCostPrice: (subject: AccessSubject) => check(subject, "reports.profit"),
  seeProfitReports: (subject: AccessSubject) => check(subject, "reports.profit"),
  manageProducts: (subject: AccessSubject) => check(subject, "inventory.products"),
  adjustStock: (subject: AccessSubject) => check(subject, "inventory.manage"),
  refundOrVoid: (subject: AccessSubject) => check(subject, "sales.refund"),
  manageUsers: (subject: AccessSubject) => check(subject, "users.manage"),
  manageRoles: (subject: AccessSubject) => check(subject, "roles.manage"),
  manageBusiness: (subject: AccessSubject) => check(subject, "settings.manage"),
  manageBranches: (subject: AccessSubject & BranchScopeSession) => isHeadOffice(subject) && check(subject, "settings.manage"),
  manageOrganization: (subject: AccessSubject & BranchScopeSession) => isHeadOffice(subject) && check(subject, "settings.manage"),
  viewSettings: (subject: AccessSubject) => check(subject, "settings.view") || check(subject, "settings.manage"),
  manageEmail: (subject: AccessSubject) => check(subject, "settings.email"),
  manageCustomers: (subject: AccessSubject) => check(subject, "customers.manage"),
  takeAccountPayments: (subject: AccessSubject) => check(subject, "sales.view"),
  recordExpenses: (subject: AccessSubject) => check(subject, "accounting.manage"),
  manageCrm: (subject: AccessSubject) => check(subject, "crm.manage"),
  manageAccounts: (subject: AccessSubject) => check(subject, "accounting.manage"),
  managePayroll: (subject: AccessSubject) => check(subject, "accounting.payroll"),
  manageCentralPayroll: (subject: AccessSubject & BranchScopeSession) => isHeadOffice(subject) && check(subject, "accounting.payroll"),
  viewVariance: (subject: AccessSubject) => check(subject, "sales.view_variance"),
  manageStaffRecords: (subject: AccessSubject) => check(subject, "staff.manage"),
  manageProjects: (subject: AccessSubject) => check(subject, "projects.manage"),
  managePurchasing: (subject: AccessSubject) => check(subject, "purchasing.manage"),
  usePos: (subject: AccessSubject) => check(subject, "sales.view"),
} as const;
