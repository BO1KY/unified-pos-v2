# ERP implementation plan

## Goal

Give Unified POS a routed, role-aware back office that can present a broad ERP surface without overwhelming the user, and keep the existing POS behaviour intact. ERPNext is a reference for **what an ERP covers**, not a design or code source. The visual identity, components and conventions of Unified POS are preserved.

## Working rules

- Keep the app runnable after every phase: `npm run typecheck`, `npm run build` and `npm run test:nav` must pass.
- One module, one page. Do not add placeholder pages or dead buttons.
- Hide what a role cannot use and also refuse the URL; the API remains the final authority.
- Money stays in integer cents; stock changes go through the ledger in a transaction.
- No copied ERPNext/Frappe code, UI, doctypes or dependencies. No new component library.
- Record deferred scope explicitly rather than half-building it.

## Phases

### Phase 0 - Baseline and evidence (done)

- Installed dependencies, generated Prisma Client, recorded that typecheck and build pass before changes.
- Confirmed the live back office could not be audited: no demo credentials were supplied and no local PostgreSQL/Docker runtime was available. This is a verification gap, not a feature gap.
- Existing README, feature map, parity list and design-system docs reviewed.

Exit criteria: baseline commands pass; limitations written down.

### Phase 1 - Information architecture and shell (done)

- Added a 10-module sitemap in `components/back-office/nav.ts`: Overview; Sales & POS; Inventory; Purchasing; Customers & CRM; Accounting; Reports; Projects; Staff; Settings.
- Added routed pages for every module destination (31 destinations), replacing the single tab page.
- Added `BackOfficeShell` with a persistent sidebar, active-module expansion, mobile drawer, breadcrumbs, dynamic page titles, theme toggle and sign-out.
- Added a page-level role gate in `lib/back-office-access.ts`, enforced by `middleware.ts`, with role-aware sidebar filtering.
- Added permanent redirects for every old flat tab name in `next.config.mjs`.

Exit criteria: every nav destination renders a real screen; forbidden URLs redirect; old bookmarks work.

### Phase 2 - Staff and Settings separation (done)

- Staff now holds the staff directory, attendance, leave, the roles reference and user accounts.
- Settings holds the business profile and branding, branches, POS/receipts, inventory rules, email integrations and security.
- Admins can change settings; managers can open the settings pages in read-only mode except Email & integrations and User accounts, which are admin-only.
- The roles page is a read-only matrix generated from `lib/rbac.ts`, so the explanation cannot drift from the server policy.
- The settings landing page explains the Staff-versus-Settings split and links to people pages the role can use.

Exit criteria: no people task and business-wide switch share a page; managers cannot change admin-only settings.

### Phase 3 - ERP capability coverage (existing, re-exposed)

This round did not invent new database models. It preserved and re-exposed the ERP modules already in the repository, under the new navigation:

- Selling: POS, discounts, quotes, invoices, refunds/voids, held carts, offline queue.
- Buying: suppliers and the purchase-order lifecycle.
- Stock: products, adjustments, stocktakes, transfers, ledger, labels and CSV.
- Accounting: chart of accounts, journal, financial statements, expenses.
- CRM: customers, credit, leads, pipeline and activities.
- HR: employees, attendance, leave and approvals.
- Projects: projects and tasks.
- Reports and settings: dashboards, sales/stock/shift reports, branding, receipts, branches, stock and security policy.

Limits and partial areas are tracked in [erp-feature-matrix.md](erp-feature-matrix.md).

Exit criteria: every existing feature is reachable from a module page without losing functionality.

### Phase 4 - Tests and documentation (done)

- `scripts/nav-test.ts` checks 31 destinations against the filesystem, label and URL uniqueness, and the role policy for all three roles. It needs no database.
- `docs/back-office-sitemap.md` documents the three-level navigation, redirects and access matrix.
- `docs/back-office-guide.md` is the user-facing guide.
- `docs/erp-feature-matrix.md` records built, partial and deferred capabilities.
- `docs/operations.md` covers environment, migrations, backup, restore and verification.
- README paths and settings names were updated to match the new UI.

Exit criteria: a developer can add a destination and know what to update; an operator can back up and restore.

### Phase 5 - Verification and hand-off (partly blocked)

- Done: `npm run typecheck`, `npm run build`, `npm run test:nav`.
- Blocked: live-browser walkthrough and before/after screenshots. Reasons: no demo credentials for the deployed app and no local database/Docker runtime in this environment. Do not fabricate screenshots or sign-in sessions.
- Unblock by supplying credentials for a test tenant, or a reachable PostgreSQL and `.env` locally. Then walk every module as admin, manager and cashier.

Exit criteria for release: the three commands pass; a human has clicked every nav destination in all three roles; a backup has been restored into a scratch database.

## Deferred backlog

Priority is about business risk and dependency order, not a promise of dates.

| Priority | Item | Scope and acceptance criteria | Depends on |
| --- | --- | --- | --- |
| P0 | Automatic ledger postings | Sales, refunds, expenses, stock adjustments and purchases create balanced journal entries once; reversing a source document reverses its posting; trial balance still balances | Account mapping table and posting service |
| P0 | Restore drill | A production-shaped `pg_dump` restores into a scratch database; README commands verified; retention documented | Operations access |
| P1 | Purchasing returns and partial transfer receipt | Supplier return writes a debit note and stock-out; transfers can receive less than sent with a reason; tests cover both | Stock ledger extensions |
| P1 | AR/AP ageing and customer/supplier reports | Ageing buckets from payments and open balances; CSV export; branch filter | Ledger postings or document dates |
| P1 | Custom roles and audit-log viewer | Permission sets beyond the fixed three roles; sensitive actions recorded and viewable by admins | Role model migration and audit table |
| P2 | Tax engine | Multiple named rates per product, inclusive/exclusive pricing, customer tax codes; reports reconcile to tax totals | Product tax model migration |
| P2 | Batch/expiry, serial/IMEI, variants, kits | Stock and sale lines identify the batch/serial/variant; FEFO optional; ledger remains auditable | Stock data model redesign |
| P2 | Multi-currency | Document currency plus business currency, stored rates, reporting conversion | Accounting postings |
| P3 | Payroll and rosters | Pay runs, deductions and payslips per local rules; roster shifts | HR data model and legal review |
| P3 | Scheduled reports and alerts | Email/CSV on a schedule; low-stock and overdue-account alerts | Job runner and SMTP |
| P3 | External integrations | Payment gateway, SMS/WhatsApp, accounting export, webhooks | Provider contracts and idempotent delivery |
| Later | Manufacturing, fixed assets, bank reconciliation, customer portal, multi-company | Full ERP depth, each its own project | Prior accounting and stock work |

## Change checklist

When adding or moving a destination:

1. Add or edit the module/section in `components/back-office/nav.ts`.
2. Create the route page under `app/app/back-office/...` that renders a shared screen component.
3. Add the access prefix in `lib/back-office-access.ts` and the expected role outcome in `scripts/nav-test.ts`.
4. Add a redirect in `next.config.mjs` if an old URL is being replaced.
5. Update `docs/back-office-sitemap.md` and the relevant entry in `docs/erp-feature-matrix.md`.
6. Run `npm run typecheck`, `npm run build` and `npm run test:nav`.

## Non-goals in this round

- Copying ERPNext's visual language or using its stack.
- New ERP data models merely to make the menu look fuller.
- Payroll, manufacturing, fixed assets or multi-company accounting.
- Live screenshots or an audit based on guessed credentials.
