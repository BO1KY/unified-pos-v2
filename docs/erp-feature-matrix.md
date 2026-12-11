# ERP feature matrix

This is the honest state of the ERP surface in Unified POS. ERPNext's public demo and documentation were used as a **functional reference only** for which business areas an ERP should cover. No ERPNext/Frappe code, Desk UI, doctypes, iframes or dependencies are used; everything below is this project's own Next.js, Prisma and PostgreSQL implementation.

Status key: **Built** = usable today. **Partial** = useful subset with a known limit. **Deferred** = deliberately not in this round and listed in the implementation plan.

## Selling and point of sale

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Touch/keyboard till, barcode lookup, cart, split tender | Built | `/app/pos` | `Sale`, `SalePayment`; cash, card and other tenders can be mixed |
| Customer default, line and cart discounts | Built | POS and back office | Percentage or fixed amount; shared arithmetic in `lib/discounts.ts` |
| Held carts, quotes, invoices | Built | POS; Sales & POS → Receipts | Server-held carts; quotes convert once; invoices numbered on first print |
| Receipts: print and email | Built | POS; Settings → POS & receipts | Browser print; SMTP email; 58 mm or 80 mm preview |
| Refunds and voids with stock and credit reversal | Built | Sales & POS → Receipts & refunds | Manager/admin only; reason required; refundable quantity enforced |
| Offline selling and sync | Built | `/app/pos` (IndexedDB queue) | Idempotent sync by client UUID; reserved receipt-number blocks |
| Customer accounts, credit limit and payments on account | Built | Customers | Payments need an open shift; a zero limit means cash only |
| Separate sales-order fulfilment stage | Partial | Quotes and completed sales | No pick/pack/ship workflow; quotes do not reserve stock |
| Price lists, promotions, loyalty, gift cards, bundles, modifiers | Deferred | — | Retail extras outside this round |
| Restaurant tables, kitchen display, QR ordering | Deferred | — | Out of scope for a retail POS |

## Buying and suppliers

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Supplier records with archive and restore | Built | Purchasing → Suppliers | Kept separate from customer records |
| Purchase orders: draft, sent, partly/fully received, closed short, cancelled | Built | Purchasing → Purchase orders | Per-branch `PO-` numbers; no over-receipt; updates product cost |
| Receiving stock at the ordered unit cost | Built | Purchase orders | Writes stock ledger rows in one transaction |
| Purchase requisitions, approval chains, landed costs, supplier returns | Deferred | — | Documented backlog |

## Inventory and stock

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Products, categories, SKU, barcode, price, tax rate, image, website visibility | Built | Inventory → Products & categories | Cashiers see the catalogue read-only; cost hidden by DTO |
| Stock per branch | Built | Inventory | Branches act as stock locations |
| Immutable stock ledger and cached on-hand quantity | Built | Inventory → Stock ledger | Ledger row and cached quantity move in the same transaction |
| Stock adjustments with reason/type and no below-zero result | Built | Inventory → Stock adjustments | Manager/admin only |
| Stocktakes with expected quantities hidden while counting | Built | Inventory → Stocktakes | One open count per branch; uncounted products untouched |
| Branch transfers | Built | Inventory → Transfers | Sent stock leaves immediately; receiver adds it on receipt |
| CSV product import/export and Code 128 shelf labels | Built | Products & categories | |
| Negative-stock sales policy | Built | Settings → Inventory rules | Online sales can be refused; offline sales are always kept |
| Batches, expiry/FEFO, serial/IMEI, variants, kits, bin locations | Deferred | — | Requires new stock models |
| Reorder points and suggested purchase orders | Deferred | — | Planned after purchasing refinements |
| Partial transfer receipt | Deferred | — | Receive in full; count shortages at destination |

## Accounting and expenses

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Chart of accounts with standard 15-account starter chart | Built | Accounting → Chart of accounts | Asset, liability, equity, income and expense types |
| Balanced journal entries with reversal | Built | Accounting → Journal entries | Reversal creates the mirror entry |
| Trial balance, profit and loss, balance sheet, per-account ledger | Built | Accounting → Financial reports | Balance sheet reports whether it balances |
| Expense recording by category with tax split | Built | Accounting → Expenses | Managers/admins record; only admins delete |
| Single tax rate per product plus business default | Partial | Products and Organization settings | No tax codes, multiple rates or destination rules |
| Automatic GL postings from sales, purchases, payroll or stock | Deferred | — | POS and expense documents do not post to the ledger yet |
| AR/AP ageing, bank reconciliation, payment terms, fixed assets, multi-currency | Deferred | — | Requires ledger postings and new documents first |
| Commercial invoices | Built | Sales | Printed/emailed from a completed sale; this is not a GL posting |

## Customers and CRM

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Customer records, credit limits, balances, default discounts, statements | Built | Customers | Archived, not deleted, so history survives |
| Leads, pipeline stages, probability, won/lost | Built | Customers & CRM → CRM pipeline | Manager/admin |
| Activities with due dates and overdue view | Built | CRM pipeline → Activities tab | Calls, meetings and to-dos |
| Convert a won lead into a customer | Built | Lead detail | Avoids duplicate entry |
| Campaigns, email marketing, consent tracking, customer portal | Deferred | — | Not part of this round |

## People and HR

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Employee records: department, job title, start date, status, linked login | Built | Staff → Staff directory | Manager/admin; a login can be linked |
| Attendance check-in/check-out and hours | Built | Staff → Attendance | Cashiers see their own records |
| Leave types, balances, requests, approval and refusal with reason | Built | Staff → Leave requests | Cashiers request their own leave |
| Payroll, rosters, recruitment, appraisals, employee expense claims | Deferred | — | Payroll depends on local tax rules |

## Projects

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Projects with status, dates and owners | Built | Projects | Manager/admin |
| Tasks with status, priority, assignee and due date | Built | Projects | |
| Timesheets, milestones, Gantt, project billing | Deferred | — | Not in this round |

## Reports

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Dashboard with revenue, takings, profit and stock signals | Built | Overview | Cashier view hides cost/profit |
| Sales summary and transaction list, date presets and branch filter | Built | Reports; Sales | CSV/PDF exports where offered |
| Stock ledger, shifts, X/Z reports and cash movements | Built | Inventory; Sales & POS → Shifts | Cash-up arithmetic documented in the README |
| Expense totals by category | Built | Accounting → Expenses | |
| Customer, supplier, tax, AR/AP ageing and scheduled reports | Deferred | — | Needs more accounting documents and delivery infrastructure |

## Administration, access and channels

| Capability | Status | Where | Notes |
| --- | --- | --- | --- |
| Three fixed roles with server-enforced permissions | Built | Staff → User accounts; `lib/rbac.ts` | Admin, manager, cashier |
| Per-URL workspace gate and role-aware navigation | Built | `middleware.ts`; `lib/back-office-access.ts`; `nav.ts` | Hidden and forbidden destinations both refused |
| User accounts, password reset, till PIN, activation | Built | Staff → User accounts | Admin only; own account cannot be demoted/deactivated |
| Branches, currency, tax default, time zone | Built | Settings → Branches; Settings → Organization | |
| Branding: logo, font, brand colour, receipts, auto-print | Built | Settings → Organization; POS & receipts | Brand colour reachable by CSS variables across POS, back office and website |
| Inventory and offline-PIN security policy | Built | Settings → Inventory rules; Security | |
| SMTP status and test email | Built | Settings → Email & integrations | Secrets stay in `.env`, never in the database |
| Public catalogue/profile and website enquiry form | Built | `/api/v1/public/*`, `/embed.js` | CORS-enabled, read-only, never exposes cost or exact stock |
| Custom roles/permission editor, audit-log viewer, SSO, MFA | Deferred | — | Fixed roles, JWT sessions, refresh rotation and login throttling are built |
| Scheduled backups and restore UI | Deferred | — | Operational `pg_dump`/restore routine in `docs/operations.md` |
| Webhooks, payment gateways, SMS/WhatsApp, accounting exports | Deferred | — | Each needs an external account and a delivery contract |

## Non-functional guarantees that exist

- Money is stored as integer cents; tax and proportional discount allocation are computed once and shared by server and till.
- Sales, refunds, voids, receiving, stocktakes, transfers and adjustments use database transactions.
- Offline sale sync is idempotent by `clientSaleUuid`; offline receipt numbers are reserved in blocks.
- Cost prices are stripped from cashier responses; refunds/voids are manager-only.
- Refresh tokens are hashed, rotated and reuse-detected; login and PIN attempts are throttled in the database.

## Known limits to state before go-live

- POS sales and expenses are not posted to the general ledger automatically.
- One tax rate per product, no tax jurisdictions or customer tax codes.
- Costs are per product, not per batch; there is no batch/expiry or serial tracking.
- Stocktakes count against on-hand at completion; finish counts in a quiet period.
- Transfers are received in full; a shortfall is handled by a stocktake at the destination.
- Direct ESC/POS printing needs a local print agent; the browser print dialog is the supported path.
- Email requires SMTP configuration in `.env`; without it, receipts cannot be emailed and enquiries are only stored.
- The UI is English-only. There is no multi-currency or payroll.

The machine-readable backlog and sequencing are in [erp-implementation-plan.md](erp-implementation-plan.md). Historical reference comparisons remain in [feature-map.md](feature-map.md) and [feature-parity.md](feature-parity.md).
