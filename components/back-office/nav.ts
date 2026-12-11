import type { AccessSubject } from "../../lib/permissions";
import { canAccessBackOfficePath } from "../../lib/back-office-access";

// The back-office sitemap: primary modules, then the few destinations inside each one.
// This file is shared by the shell, the landing pages and scripts/nav-test.ts, so it must
// stay free of React imports.

export type NavIcon =
  | "overview"
  | "sales"
  | "inventory"
  | "purchasing"
  | "customers"
  | "accounting"
  | "reports"
  | "projects"
  | "staff"
  | "settings";

export type NavSection = {
  key: string;
  label: string;
  href: string;
  description?: string;
  external?: boolean;
};

export type NavModule = {
  key: string;
  label: string;
  icon: NavIcon;
  href: string;
  sections: NavSection[];
};

const base = "/app/back-office";

export const NAV_MODULES: NavModule[] = [
  {
    key: "overview",
    label: "Overview",
    icon: "overview",
    href: `${base}/overview`,
    sections: [],
  },
  {
    key: "sales",
    label: "Sales & POS",
    icon: "sales",
    href: `${base}/sales/receipts`,
    sections: [
      { key: "receipts", label: "Receipts & refunds", href: `${base}/sales/receipts` },
      { key: "shifts", label: "Shifts & cash-up", href: `${base}/sales/shifts` },
      { key: "till", label: "Open till (POS)", href: "/app/pos", external: true },
    ],
  },
  {
    key: "inventory",
    label: "Inventory",
    icon: "inventory",
    href: `${base}/inventory/products`,
    sections: [
      { key: "products", label: "Products & categories", href: `${base}/inventory/products` },
      { key: "adjustments", label: "Stock adjustments", href: `${base}/inventory/adjustments` },
      { key: "stocktakes", label: "Stocktakes", href: `${base}/inventory/stocktakes` },
      { key: "transfers", label: "Transfers", href: `${base}/inventory/transfers` },
      { key: "ledger", label: "Stock ledger", href: `${base}/inventory/ledger` },
    ],
  },
  {
    key: "purchasing",
    label: "Purchasing",
    icon: "purchasing",
    href: `${base}/purchasing/orders`,
    sections: [
      { key: "orders", label: "Purchase orders", href: `${base}/purchasing/orders` },
      { key: "suppliers", label: "Suppliers", href: `${base}/purchasing/suppliers` },
    ],
  },
  {
    key: "customers",
    label: "Customers & CRM",
    icon: "customers",
    href: `${base}/customers`,
    sections: [
      { key: "customers", label: "Customers", href: `${base}/customers` },
      { key: "pipeline", label: "CRM pipeline", href: `${base}/crm/pipeline` },
      { key: "inquiries", label: "Website enquiries", href: `${base}/customers/inquiries` },
    ],
  },
  {
    key: "accounting",
    label: "Accounting",
    icon: "accounting",
    href: `${base}/accounting/journal`,
    sections: [
      { key: "journal", label: "Journal entries", href: `${base}/accounting/journal` },
      { key: "accounts", label: "Chart of accounts", href: `${base}/accounting/accounts` },
      { key: "reports", label: "Financial reports", href: `${base}/accounting/reports` },
      { key: "expenses", label: "Expenses", href: `${base}/accounting/expenses` },
      { key: "payroll", label: "Payroll & payslips", href: `${base}/accounting/payroll` },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    icon: "reports",
    href: `${base}/reports`,
    sections: [],
  },
  {
    key: "projects",
    label: "Projects",
    icon: "projects",
    href: `${base}/projects`,
    sections: [],
  },
  {
    key: "staff",
    label: "Staff",
    icon: "staff",
    href: `${base}/staff/directory`,
    sections: [
      { key: "directory", label: "Staff directory", href: `${base}/staff/directory` },
      { key: "attendance", label: "Attendance", href: `${base}/staff/attendance` },
      { key: "leave", label: "Leave requests", href: `${base}/staff/leave` },
      { key: "roles", label: "Roles & permissions", href: `${base}/staff/roles` },
      { key: "accounts", label: "User accounts", href: `${base}/staff/accounts` },
    ],
  },
  {
    key: "settings",
    label: "Settings",
    icon: "settings",
    href: `${base}/settings`,
    sections: [
      {
        key: "organization",
        label: "Organization",
        href: `${base}/settings/organization`,
        description: "Company profile, logo, branding, contact details and website text.",
      },
      {
        key: "branches",
        label: "Branches & stores",
        href: `${base}/settings/branches`,
        description: "Store locations and the short codes used on receipts and stock records.",
      },
      {
        key: "pos-receipts",
        label: "POS & receipts",
        href: `${base}/settings/pos-receipts`,
        description: "Receipt format, paper width, print behaviour and a live receipt preview.",
      },
      {
        key: "inventory",
        label: "Inventory rules",
        href: `${base}/settings/inventory`,
        description: "How the till behaves when stock on hand runs out.",
      },
      {
        key: "notifications",
        label: "Email & integrations",
        href: `${base}/settings/notifications`,
        description: "SMTP status for emailed receipts and website enquiry notifications.",
      },
      {
        key: "security",
        label: "Security",
        href: `${base}/settings/security`,
        description: "Offline till safeguards and administrator-only access options.",
      },
    ],
  },
];

const normalise = (pathname: string) => {
  const clean = pathname.split("?")[0].split("#")[0].replace(/\/+$/, "");
  return clean || base;
};

function matches(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Modules and sections a role may see. A module is hidden when none of its destinations
// are allowed, so the sidebar never offers an empty or forbidden workspace.
export function visibleModules(subject: AccessSubject): NavModule[] {
  return NAV_MODULES.map((m) => {
    const sections = m.sections.filter((s) => canAccessBackOfficePath(subject, s.href));
    return { ...m, sections };
  }).filter((m) =>
    m.sections.length > 0 ? true : canAccessBackOfficePath(subject, m.href),
  );
}

export function moduleHome(module: NavModule, subject: AccessSubject): string {
  const first = module.sections.find((s) => canAccessBackOfficePath(subject, s.href));
  return first?.href ?? module.href;
}

export function findActiveModule(
  subject: AccessSubject,
  pathname: string,
): { module: NavModule; section: NavSection | null } | null {
  const path = normalise(pathname);
  const modules = visibleModules(subject);
  let best: { module: NavModule; section: NavSection | null } | null = null;
  let bestLength = -1;
  for (const module of modules) {
    for (const section of module.sections) {
      if (matches(section.href, path) && section.href.length > bestLength) {
        best = { module, section };
        bestLength = section.href.length;
      }
    }
    if (matches(module.href, path) && module.href.length > bestLength) {
      best = { module, section: null };
      bestLength = module.href.length;
    }
  }
  return best;
}

// Breadcrumb labels for the header. The shell keeps the page title and breadcrumb in one
// place so routes never need to repeat them.
export function destinationLabel(subject: AccessSubject, pathname: string): { title: string; crumb: string[] } {
  const active = findActiveModule(subject, pathname);
  if (!active) return { title: "Back office", crumb: [] };
  const crumb = [active.module.label];
  if (active.section && active.section.href !== active.module.href) crumb.push(active.section.label);
  return { title: active.section?.label ?? active.module.label, crumb };
}
