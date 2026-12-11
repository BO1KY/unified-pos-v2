"use client";

import { Accounting } from "./Accounting";
import { Crm } from "./Crm";
import { Dashboard } from "./Dashboard";
import { EmailSettings } from "./EmailSettings";
import { Expenses } from "./Expenses";
import { HR } from "./HR";
import { Inventory } from "./Inventory";
import { Ledger } from "./Ledger";
import { Parties } from "./Parties";
import { Projects } from "./Projects";
import { Purchasing } from "./Purchasing";
import { Payroll } from "./Payroll";
import { ReportsPanel, ShiftsPanel } from "./ReportsPanel";
import { SalesPanel } from "./SalesPanel";
import {
  BranchesSettings,
  BusinessProfileSettings,
  InventorySettings,
  PosReceiptSettings,
  RolesAndPermissions,
  SecuritySettings,
  SettingsLanding,
  StaffAccountsSettings,
} from "./SettingsPanels";
import { useBackOffice } from "./BackOfficeShell";

// Thin route screens: they take the signed-in role from the shell and give each panel the
// one view the URL asks for. Keeping this mapping in one file makes the routes easy to audit
// against components/back-office/nav.ts and scripts/nav-test.ts.

export function OverviewScreen() {
  return <Dashboard />;
}

export function ReceiptsScreen() {
  const { me } = useBackOffice();
  return <SalesPanel role={me.role} />;
}

export function ShiftsScreen() {
  return <ShiftsPanel />;
}

export function ProductsScreen() {
  const { me } = useBackOffice();
  return <Inventory role={me.role} view="products" />;
}

export function AdjustmentsScreen() {
  const { me } = useBackOffice();
  return <Inventory role={me.role} view="adjustments" />;
}

export function StocktakesScreen() {
  return <Purchasing section="stocktake" />;
}

export function TransfersScreen() {
  return <Purchasing section="transfers" />;
}

export function StockLedgerScreen() {
  return <Ledger />;
}

export function PurchaseOrdersScreen() {
  return <Purchasing section="orders" />;
}

export function SuppliersScreen() {
  return <Parties view="suppliers" />;
}

export function CustomersScreen() {
  return <Parties view="customers" />;
}

export function InquiriesScreen() {
  return <Parties view="inquiries" />;
}

export function PipelineScreen() {
  return <Crm />;
}

export function JournalScreen() {
  return <Accounting view="journal" />;
}

export function ChartOfAccountsScreen() {
  return <Accounting view="accounts" />;
}

export function FinancialReportsScreen() {
  return <Accounting view="reports" />;
}

export function PayrollScreen() {
  return <Payroll />;
}

export function ExpensesScreen() {
  const { me } = useBackOffice();
  return <Expenses role={me.role} />;
}

export function ReportsScreen() {
  return <ReportsPanel />;
}

export function ProjectsScreen() {
  const { me } = useBackOffice();
  return <Projects meId={me.id} />;
}

export function StaffDirectoryScreen() {
  const { me } = useBackOffice();
  return <HR me={me} view="employees" />;
}

export function AttendanceScreen() {
  const { me } = useBackOffice();
  return <HR me={me} view="attendance" />;
}

export function LeaveScreen() {
  const { me } = useBackOffice();
  return <HR me={me} view="leave" />;
}

export function RolesScreen() {
  return <RolesAndPermissions />;
}

export function StaffAccountsScreen() {
  return <StaffAccountsSettings />;
}

export function SettingsHomeScreen() {
  return <SettingsLanding />;
}

export function OrganizationSettingsScreen() {
  const { me } = useBackOffice();
  return <BusinessProfileSettings role={me.role} />;
}

export function BranchSettingsScreen() {
  const { me } = useBackOffice();
  return <BranchesSettings role={me.role} />;
}

export function ReceiptSettingsScreen() {
  const { me } = useBackOffice();
  return <PosReceiptSettings role={me.role} />;
}

export function InventorySettingsScreen() {
  const { me } = useBackOffice();
  return <InventorySettings role={me.role} />;
}

export function NotificationSettingsScreen() {
  return <EmailSettings />;
}

export function SecuritySettingsScreen() {
  const { me } = useBackOffice();
  return <SecuritySettings role={me.role} />;
}
