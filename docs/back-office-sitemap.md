# Back-office sitemap

The back office is organised in three levels, so a large ERP surface still opens on one screen at a time:

1. **Primary module** in the sidebar: Overview, Sales & POS, Inventory, Purchasing, Customers & CRM, Accounting, Reports, Projects, Staff, Settings.
2. **Destination page** with its own URL under `/app/back-office/...`. Only the active module expands its section list, and only the sections the signed-in role may use are shown.
3. **Local controls** inside the page: tabs, filters, forms and detail panels. These are not URLs; use the browser back button or the module's section list to leave them.

The shared sitemap lives in `components/back-office/nav.ts`. It drives the sidebar, mobile drawer, breadcrumbs, page titles, the Settings landing cards and `npm run test:nav`, so navigation and access rules cannot drift apart.

## Destinations

| Module | Page | URL | Local controls (level 3) |
| --- | --- | --- | --- |
| Overview | Overview | `/app/back-office/overview` | Dashboard figures; cashiers see a reduced view without cost or profit |
| Sales & POS | Receipts & refunds | `/app/back-office/sales/receipts` | Date range, status filter, search, sale detail, reprint, refund; refund needs a manager |
| Sales & POS | Shifts & cash-up | `/app/back-office/sales/shifts` | Open shift, X report, cash in/out, close shift, Z-report history |
| Inventory | Products & categories | `/app/back-office/inventory/products` | Search, CSV export; add/edit/categories for managers; cashiers read-only |
| Inventory | Stock adjustments | `/app/back-office/inventory/adjustments` | Adjustment form and current stock-on-hand table |
| Inventory | Stocktakes | `/app/back-office/inventory/stocktakes` | Start count, count sheet, show/hide expected, complete or cancel |
| Inventory | Transfers | `/app/back-office/inventory/transfers` | Create transfer, receive, cancel |
| Inventory | Stock ledger | `/app/back-office/inventory/ledger` | Date range, filters, CSV export |
| Purchasing | Purchase orders | `/app/back-office/purchasing/orders` | Create order, send, receive, close short, cancel |
| Purchasing | Suppliers | `/app/back-office/purchasing/suppliers` | Add/edit, archive and restore suppliers |
| Customers & CRM | Customers | `/app/back-office/customers` | Search, credit limit, default discount, statement, edit, archive/restore |
| Customers & CRM | CRM pipeline | `/app/back-office/crm/pipeline` | Pipeline and Activities tabs; lead detail; convert a won lead to a customer |
| Customers & CRM | Website enquiries | `/app/back-office/customers/inquiries` | Read-only enquiries saved from the public contact form |
| Accounting | Journal entries | `/app/back-office/accounting/journal` | Balanced journal form, recent entries, reverse an entry |
| Accounting | Chart of accounts | `/app/back-office/accounting/accounts` | Add/edit/archive accounts; install the standard chart |
| Accounting | Financial reports | `/app/back-office/accounting/reports` | Trial balance, profit and loss, balance sheet, account ledger |
| Accounting | Expenses | `/app/back-office/accounting/expenses` | Record by category and tax; admins can delete |
| Reports | Reports | `/app/back-office/reports` | Date presets, branch filter, totals, CSV and PDF export |
| Projects | Projects | `/app/back-office/projects` | Projects, tasks, status and assignments |
| Staff | Staff directory | `/app/back-office/staff/directory` | Employee records, department, job title, linked login |
| Staff | Attendance | `/app/back-office/staff/attendance` | Check in/out, own history; managers see everyone |
| Staff | Leave requests | `/app/back-office/staff/leave` | Request leave, balances; managers approve/refuse |
| Staff | Roles & permissions | `/app/back-office/staff/roles` | Read-only capability matrix generated from the server policy |
| Staff | User accounts | `/app/back-office/staff/accounts` | Create user, edit role/branch, reset password, set PIN, deactivate |
| Settings | Settings home | `/app/back-office/settings` | Cards for each settings area and links to Staff people pages |
| Settings | Organization | `/app/back-office/settings/organization` | Company name, tax ID, time zone, currency, contact, website text, logo, font, brand colour |
| Settings | Branches & stores | `/app/back-office/settings/branches` | Branch list; admins add branches |
| Settings | POS & receipts | `/app/back-office/settings/pos-receipts` | Receipt font, width, header/footer, auto-print, live preview, test print |
| Settings | Inventory rules | `/app/back-office/settings/inventory` | Allow or refuse sales that would go below zero stock |
| Settings | Email & integrations | `/app/back-office/settings/notifications` | SMTP status and test email; administrator-only |
| Settings | Security | `/app/back-office/settings/security` | Offline cashier PIN switching |

## Who sees what

| Role | Modules in the sidebar | Sections hidden |
| --- | --- | --- |
| Admin | All ten | None |
| Manager | All ten | User accounts; Email & integrations. Settings and Roles are read-only |
| Cashier | Overview, Sales & POS, Inventory, Staff | Only Receipts, Products, Attendance and Leave respectively. The Staff module opens on Attendance |

The page gate is in `lib/back-office-access.ts` and runs in `middleware.ts`, so typing a forbidden URL redirects to Overview instead of rendering an access-denied wall. The API still enforces the real permissions on every request (`lib/rbac.ts`); this map only decides which workspace is visible. Cashiers also use the separate touch till at `/app/pos`, which is not part of this sitemap.

## Staff versus Settings

- **Staff** answers "who works here and what can they sign in to": directory, attendance, leave, roles reference and user accounts.
- **Settings** answers "how does the business work everywhere": profile, branches, receipt format, stock rules, email and security. Changes apply to every till and branch.

Keeping these apart means routine people tasks do not sit next to irreversible business-wide switches. The Settings home links across to the Staff pages for convenience.

## Old URLs

Bookmarks and old links are redirected in `next.config.mjs`:

| Old | New |
| --- | --- |
| `/app/back-office/dashboard` | `/overview` |
| `/app/back-office/sales` | `/sales/receipts` |
| `/app/back-office/shifts` | `/sales/shifts` |
| `/app/back-office/inventory` | `/inventory/products` |
| `/app/back-office/ledger` | `/inventory/ledger` |
| `/app/back-office/purchasing` | `/purchasing/orders` |
| `/app/back-office/parties` | `/customers` |
| `/app/back-office/crm` | `/crm/pipeline` |
| `/app/back-office/hr` and `/staff` | `/staff/attendance` |
| `/app/back-office/accounting` | `/accounting/journal` |
| `/app/back-office/expenses` | `/accounting/expenses` |

`/app/back-office` itself redirects to `/app/back-office/overview`.

## Verification

- `npm run test:nav` checks 31 destinations against the filesystem and the role policy without a database.
- `npm run typecheck` and `npm run build` must pass before a navigation change is finished.
- Legacy redirects are declared in `next.config.mjs`; add an entry there whenever a URL moves.
