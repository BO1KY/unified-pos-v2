import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { NAV_MODULES, moduleHome, visibleModules } from "../components/back-office/nav";
import { canAccessBackOfficePath } from "../lib/back-office-access";
import type { Role } from "../lib/auth";

// DB-free checks for the back-office sitemap. Run with `npm run test:nav`.
// It guards the navigation contract that is otherwise only visible by clicking:
// every destination has a page, labels are unique, and role gating matches the policy.

const ROOT = process.cwd();
const failures: string[] = [];
let checks = 0;

function check(condition: boolean, message: string) {
  checks++;
  if (!condition) failures.push(message);
}

function pageFor(href: string) {
  return path.join(ROOT, "app", href.replace(/^\//, ""), "page.tsx");
}

// 1. Every nav destination has a real route page, and each section points somewhere distinct.
const navHrefs = new Set<string>();
const externalHrefs = new Set<string>();
const moduleHrefs = new Set<string>();
const sectionHrefs = new Set<string>();
for (const module of NAV_MODULES) {
  check(module.href.startsWith("/app/back-office"), `Module ${module.key} has an off-site href: ${module.href}`);
  check(!moduleHrefs.has(module.href), `Duplicate module destination: ${module.href}`);
  moduleHrefs.add(module.href);
  navHrefs.add(module.href);
  for (const section of module.sections) {
    if (section.external) {
      externalHrefs.add(section.href);
      continue;
    }
    check(section.href.startsWith("/app/back-office"), `Section ${section.label} has an off-site href: ${section.href}`);
    check(!sectionHrefs.has(section.href), `Duplicate section destination: ${section.href}`);
    sectionHrefs.add(section.href);
    navHrefs.add(section.href);
  }
}

for (const href of navHrefs) {
  const file = pageFor(href);
  check(existsSync(file), `No page file for ${href} (expected ${path.relative(ROOT, file)})`);
}

check(
  [...externalHrefs].every((href) => href.startsWith("/app/pos")),
  "External nav links should point to the till only",
);

check(moduleHrefs.size === NAV_MODULES.length, "Two modules share the same landing page");

// 2. Labels identify one destination, so the sidebar and switchers are unambiguous.
const moduleLabels = new Set<string>();
for (const module of NAV_MODULES) {
  check(Boolean(module.label.trim()), `Module ${module.key} has no label`);
  check(!moduleLabels.has(module.label), `Duplicate module label: ${module.label}`);
  moduleLabels.add(module.label);
  const sectionLabels = new Set<string>();
  for (const section of module.sections) {
    check(Boolean(section.label.trim()), `Section ${section.key} in ${module.key} has no label`);
    check(!sectionLabels.has(section.label), `Duplicate section label in ${module.key}: ${section.label}`);
    sectionLabels.add(section.label);
  }
}

// 3. Role gating. Admins may open every destination. The sidebar only shows allowed pages,
// and its module home is always openable, so no link leads to an access-denied screen.
const ROLES: Role[] = ["ADMIN", "MANAGER", "CASHIER"];

for (const module of NAV_MODULES) {
  for (const section of module.sections) {
    check(canAccessBackOfficePath({ role: "ADMIN", isHeadOffice: true }, section.href), `Admin cannot open ${section.href}`);
  }
}

for (const role of ROLES) {
  const modules = visibleModules(role);
  check(modules.length > 0, `${role} sees an empty sidebar`);
  for (const module of modules) {
    const home = moduleHome(module, role);
    check(
      canAccessBackOfficePath(role, home),
      `${role} module ${module.key} links to a forbidden home: ${home}`,
    );
    for (const section of module.sections) {
      check(
        canAccessBackOfficePath(role, section.href),
        `${role} sees a forbidden section: ${section.label} (${section.href})`,
      );
    }
  }
}

// 4. The policy itself, stated as expectations rather than derived from the implementation.
const expect: Record<Role, { modules: string[]; denied: string[] }> = {
  ADMIN: {
    modules: ["overview", "sales", "inventory", "purchasing", "customers", "accounting", "reports", "projects", "staff", "settings"],
    denied: [],
  },
  MANAGER: {
    modules: ["overview", "sales", "inventory", "purchasing", "customers", "accounting", "reports", "projects", "staff", "settings"],
    denied: [
      "/app/back-office/staff/accounts",
      "/app/back-office/settings/notifications",
      "/app/back-office/accounting/payroll",
    ],
  },
  CASHIER: {
    modules: ["overview", "sales", "inventory", "staff"],
    denied: [
      "/app/back-office/sales/shifts",
      "/app/back-office/inventory/adjustments",
      "/app/back-office/inventory/stocktakes",
      "/app/back-office/inventory/transfers",
      "/app/back-office/inventory/ledger",
      "/app/back-office/purchasing/orders",
      "/app/back-office/customers",
      "/app/back-office/crm/pipeline",
      "/app/back-office/accounting/journal",
      "/app/back-office/reports",
      "/app/back-office/projects",
      "/app/back-office/staff/directory",
      "/app/back-office/staff/roles",
      "/app/back-office/staff/accounts",
      "/app/back-office/settings",
      "/app/back-office/accounting/payroll",
    ],
  },
};

for (const role of ROLES) {
  const visibleKeys = visibleModules(role).map((m) => m.key);
  check(
    JSON.stringify(visibleKeys) === JSON.stringify(expect[role].modules),
    `${role} modules are ${JSON.stringify(visibleKeys)}, expected ${JSON.stringify(expect[role].modules)}`,
  );
  for (const href of expect[role].denied) {
    check(!canAccessBackOfficePath(role, href), `${role} can still open ${href}`);
  }
}

// Which screen component each destination must render. This catches copy-paste route mistakes
// that a file-existence check alone would miss.
const SCREEN_FOR: Record<string, string> = {
  "/app/back-office/overview": "OverviewScreen",
  "/app/back-office/sales/receipts": "ReceiptsScreen",
  "/app/back-office/sales/shifts": "ShiftsScreen",
  "/app/back-office/inventory/products": "ProductsScreen",
  "/app/back-office/inventory/adjustments": "AdjustmentsScreen",
  "/app/back-office/inventory/stocktakes": "StocktakesScreen",
  "/app/back-office/inventory/transfers": "TransfersScreen",
  "/app/back-office/inventory/ledger": "StockLedgerScreen",
  "/app/back-office/purchasing/orders": "PurchaseOrdersScreen",
  "/app/back-office/purchasing/suppliers": "SuppliersScreen",
  "/app/back-office/customers": "CustomersScreen",
  "/app/back-office/customers/inquiries": "InquiriesScreen",
  "/app/back-office/crm/pipeline": "PipelineScreen",
  "/app/back-office/accounting/journal": "JournalScreen",
  "/app/back-office/accounting/accounts": "ChartOfAccountsScreen",
  "/app/back-office/accounting/reports": "FinancialReportsScreen",
  "/app/back-office/accounting/expenses": "ExpensesScreen",
  "/app/back-office/accounting/payroll": "PayrollScreen",
  "/app/back-office/reports": "ReportsScreen",
  "/app/back-office/projects": "ProjectsScreen",
  "/app/back-office/staff/directory": "StaffDirectoryScreen",
  "/app/back-office/staff/attendance": "AttendanceScreen",
  "/app/back-office/staff/leave": "LeaveScreen",
  "/app/back-office/staff/roles": "RolesScreen",
  "/app/back-office/staff/accounts": "StaffAccountsScreen",
  "/app/back-office/settings": "SettingsHomeScreen",
  "/app/back-office/settings/organization": "OrganizationSettingsScreen",
  "/app/back-office/settings/branches": "BranchSettingsScreen",
  "/app/back-office/settings/pos-receipts": "ReceiptSettingsScreen",
  "/app/back-office/settings/inventory": "InventorySettingsScreen",
  "/app/back-office/settings/notifications": "NotificationSettingsScreen",
  "/app/back-office/settings/security": "SecuritySettingsScreen",
};

for (const href of navHrefs) {
  const screen = SCREEN_FOR[href];
  check(Boolean(screen), `No expected screen registered for ${href}`);
  if (!screen) continue;
  const source = readFileSync(pageFor(href), "utf8");
  check(source.includes(`<${screen} />`), `Page for ${href} does not render <${screen} />`);
}

check(
  Object.keys(SCREEN_FOR).length === navHrefs.size,
  "Screen map and navigation sitemap have different destination counts",
);

if (failures.length > 0) {
  console.error(`\nBack-office navigation test failed (${failures.length} of ${checks} checks):`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log(`Back-office navigation OK: ${checks} checks, ${navHrefs.size} destinations, ${ROLES.length} roles.`);
