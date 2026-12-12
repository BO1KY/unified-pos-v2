# Multi-branch operating model

## Scope and source of truth

`Business` is the organization. `Branch` records are independently operated locations. Scope is explicit, not inferred from a branch name, record order, or a hard-coded `MAIN` id. `Branch.isHeadOffice` marks the single head-office branch per business, enforced by a partial unique index. `Branch.isActive` controls whether inappropriate new branch transactions may proceed. `Session.isHeadOffice` is populated from the user's current branch after the server re-reads the active user; branch users cannot elevate scope through request parameters.

A branch sale uses `session.branchId` unless Head Office explicitly supplies a permitted branch read scope. Transactional writes always require one explicit branch; `all` is read-only reporting scope. `lib/branch-scope.ts` contains shared checks. Branch filters are applied in backend queries, not only in navigation.

The currently implemented one-pool-per-branch inventory model is not a warehouse-level inventory model. Separate warehouses per branch, branch registers beyond independent branch POS sessions, branch-specific price/tax lists, and branch-owned receivables are not implemented. Branch creation accepts metadata, configuration JSON, module flags, and a template id, but module flags are not yet a complete module-enforcement matrix. Branch `settings` and `modules` are persisted for configuration inheritance; only fields already consumed by application routes have runtime effects.

## Shared versus branch-owned data

### Organization/shared master data

- Organization profile, currency, tax defaults, branding, roles, permission templates, branch templates.
- `Category`, shared product catalog entries, SKU/barcode, product variants represented in product names where used, global `Supplier`.
- `Customer` when `branchId` is null. When `branchId` names a branch, list/detail/edit access is restricted to that branch; Head Office can access all. Customer discounts and currently implemented credit balances remain customer-level, not automatically separate per-branch receivables.
- CRM leads/activities, projects/tasks, leave types, chart of accounts, and other records not listed below are currently organization-scoped where implemented; they are not retroactively branch-scoped by this migration.
- Shared master-data changes do not overwrite branch-owned stock, shifts, sales, payroll snapshots, or other branch records.

### Branch-owned operational data

- `ProductStock`, `StockLedger`, sales (`Sale`, `SaleItem`, `SalePayment`), refunds, returns, voids, invoices, receipts, `PosShift`, `CashMovement`, shift reconciliation, shift-associated customer payments, held carts, quotes, branch expenses, purchase orders, stocktakes, and incoming/outgoing stock transfers.
- Branch receipt, purchase-order, transfer, quote, and invoice sequences (`receiptSeq`, `purchaseOrderSeq`, `transferSeq`, `quoteSeq`, `invoiceSeq`).
- Branch contact/configuration fields, active/head-office status, template selection, `settings`, and `modules`.
- `Employee.branchId`; user primary `branchId`; payroll `Payslip.branchId` cost allocation snapshot. Historical payroll does not follow later employee transfers.
- `AuditEvent` rows retain organization, optional branch, user, action, entity, timestamp, reason, and details.

## Branch creation, configuration, activation, and deactivation

Authorized Head Office administrators with `settings.manage` use `GET/POST /api/v1/branches`, `GET/PATCH /api/v1/branches/[id]`, `GET/POST /api/v1/branch-templates`, and `GET/PATCH /api/v1/branches/[id]`.

Creation accepts unique short `code`, `name`, address, phone, email, contact, manager, template id, settings, and module flags. Codes printed on receipts remain unique. `managerUserId` on creation reassigns an existing active organization user to the new branch; it does not create organization-wide administrator permissions. `managerName` is a contact label. Ordinary branch users cannot create another branch or another branch's records.

A `BranchTemplate` stores reusable `settings` and `modules`. Creating a branch with `templateId` copies those JSON values at creation; later template edits do not silently rewrite existing branches. Organization-approved defaults not represented in those fields require explicit configuration.

Deactivation (`isActive=false`, `reason` optional) is refused for the head-office branch. Before a branch can be deactivated, the server checks and refuses when any remain: open POS shifts, `SENT` or `PARTIAL` transfers in either direction, `DRAFT`/`ORDERED`/`PARTIAL` purchase orders, or open stocktakes. Deactivation does not delete or move history. Inactive branches retain sales, inventory, accounting, payroll, employee, transfer, shift, and audit history. Sale creation checks active branch status; shift opening, transfer creation, purchasing checks, and other branch checks added by this work refuse inappropriate new transactions where implemented. Reactivation uses `isActive=true`. Branch deletion is not provided. An explicit head-office administrator can update supported branch fields but cannot rename scope by choosing `all` for a write.

Suggested UI path: **Back office → Settings → Branches & stores**. Branch-specific workspace clearly shows branch name/code. Head Office branch selectors show individual branches or **All branches** only where consolidated read scope is supported.

## Branch permissions

Roles are organization-wide definitions; permissions are checked per request. `isHeadOffice` is separate from `ADMIN`. A branch `ADMIN`, `MANAGER`, custom role, or user with `users.manage` does not automatically receive organization-wide scope.

| Capability | Branch user with granted permission | Head Office + granted permission |
| --- | --- | --- |
| POS, sales, shifts, inventory, purchasing, staff operations | Own branch only | Own branch; selected explicit branch where implemented; no `all` transactional writes |
| Customer records | Shared customers plus own-branch customers; create/edit restricted to own branch | All; branch or shared assignment |
| Employee records | Own branch; no organization-wide salary list in employee directory | All branches; branch or shared employee assignment |
| Reports/dashboard | Own branch | Own branch, one branch, consolidated `all`, branch comparison where implemented |
| Sales receipts | Cashier sees own receipts; branch manager sees branch receipts | Business-scoped receipt detail and branch-filtered lists where implemented |
| Branch create/configure/activate/deactivate | No | Head Office administrator with `settings.manage` |
| Organization-wide business settings/shared configuration | No organization-wide override | Head Office administrator with `settings.manage` |
| Roles and user administration | Branch-scope operations where granted; no administrator escalation added by this work | Organization-wide role/user administration with `users.manage` / `roles.manage`; administrator assignment checks added on user routes |
| Payroll/payslips | Permitted branch inputs; no organization-wide payroll | `can.manageCentralPayroll`: `isHeadOffice` + `accounting.payroll`; payslip output only for authorized payroll staff |
| Interbranch transfers | Send/receive/cancel own-branch permitted transfers | Same plus explicit cross-branch administration where implemented |

Backend checks repeat organization `businessId`, branch `branchId`, session scope, shift/order/transfer membership, employee/customer/product ownership checks, and permissions. Client-side hiding is not relied on. Requests that inject another `branchId`, object id, URL id, export filter, or report filter must fail or return no data. Public organization discovery is separate from authenticated branch data.

### Branch feature availability

Core modules are reused per branch rather than forked. Enabled capabilities are POS/till, sales/returns, inventory, stocktakes, product lookup, customers, quotes/held sales, purchasing/receiving, payments, shifts/cash-up, expenses, branch staff operations, branch reports, and per-branch numbering. Interbranch transfers connect branches. Head Office adds branch administration, consolidated views, shared governance, centralized payroll, and cross-branch inspection. POS registers are currently independent branch POS sessions, not separate register identities. Warehouse operations, branch price overrides, tax templates, and complete per-module inheritance are not fully implemented; persisted `modules` flags must not be read as proof that every route enforces them.

## Inventory isolation

`ProductStock` and `StockLedger` are keyed/scoped by product + branch (with ledger rows retaining branch, user, movement type, quantity, reference, cost, timestamp). Consolidated inventory is reporting aggregation only; it is never a shared selling pool. Selling in Branch A changes only Branch A stock. Sale creation checks product organization, active/non-blocked status, branch shift, branch customer access, and branch stock as implemented. Branch A cannot reduce Branch B stock. Reorder/low-stock checks are per branch. Sales in each branch retain branch-correct inventory movement, payment, shift, receipt, invoice, and document context. Shared products do not imply shared quantities.

Branch creation does not copy existing stock or opening balances unless explicitly performed; no implicit transfer or money movement occurs. Inventory `valuation` in `/api/v1/inventory/overview` uses recorded `Product.costPrice`, which is currently organization-level rather than per-branch valuation.

### Controlled interbranch transfers

`StockTransfer` identifies source/destination branches, number, notes, sent/received actors, timestamps, `SENT`, `PARTIAL`, `RECEIVED`, or `CANCELLED`. Source stock is decremented on dispatch. Destination stock is not incremented until receipt. `SENT` means in transit; `PARTIAL` means some but not all lines/units received. Each `StockTransferLine` retains ordered `quantity`, `quantityReceived`, discrepancy number retained by schema, and `discrepancyReason`; `discrepancyReason` can be recorded with a partial receipt. Receive accepts full remaining receipt or per-line quantities; over-receipt, unknown lines, duplicate lines, invalid quantities, and receipt by another branch are refused. Only `SENT`/`PARTIAL` can receive; only `SENT`/`PARTIAL` can cancel; received/cancelled transfers cannot be changed through this workflow.

Cancel returns only unreceived quantity to source for `SENT` or `PARTIAL`. Already received units remain at destination; cancellation before any receipt returns all source stock. Dispatch, partial/full receipt, cancellation, stock ledger history, and source/destination totals are not to be treated as external sales or purchases. Consolidated reporting does not count internal transfers as external sales. Repeated receipt attempts are serialized by row locks; `quantityReceived` limits receipts to outstanding quantity. Batch/lot/serial tracking, per-transfer valuation override, inventory reservation, and forced short-close are not implemented.

## Consolidated Head Office reporting

`GET /api/v1/reports/summary` and `GET /api/v1/reports/transactions`, `/api/v1/reports`, `/api/v1/dashboard`, `/api/v1/stock/ledger`, `/api/v1/inventory/overview`, and `/api/v1/payroll/summary` support explicit branch versus consolidated scope where indicated. `branchId=all` or omitted `branchId`, for Head Office, means consolidated; a concrete `branchId` drills into one branch. Branch users are forcibly scoped to `session.branchId` regardless of injected filters. Business `businessId` scope remains mandatory.

Sales reporting includes `byBranch`, `byDay`, product/category/payment/cashier totals, discounts, refunds, revenue ex tax, tax, takings, cost, profit, branch comparison, drill-down, CSV/PDF output where wired in **Reports**. `Dashboard` offers All Branches / one branch and branch breakdown. Totals reconcile to valid branch transactions; voided sales are excluded, refunds adjusted, duplicate submissions idempotently ignored, internal transfers excluded. Currency mixing, historical exchange-rate conversion, accounting branch dimensions, complete expense/CRM/project consolidation, and all branch-owned reports are not universally implemented. No number is silently assigned to Head Office when a branch id is absent; migration backfills legacy payroll only as described below. `all` cannot be used for transactional writes.

## Centralized payroll, payslips, corrections, and branch cost allocation

Payroll administration uses `can.manageCentralPayroll` (Head Office + `accounting.payroll`), not ordinary branch `can.managePayroll`. Employees across branches are listed; salary output in ordinary branch employee directory is omitted. Branch permitted inputs such as attendance/leave may exist, but organization-wide payroll approval is not granted to ordinary branch managers. Employee `branchId`, linked user branch, `Payslip.branchId`, percentage `salesScope=EMPLOYEE|BRANCH`, employee/branch sales totals, branch name/code, job/department/sales code, and `Payslip.components` support branch cost allocation where configured.

A payslip is one `DRAFT` per employee per calendar month. Named earnings and deductions support `FIXED` and `PERCENTAGE`; percentage source is employee or branch sales for the period. Basic salary, allowance-style components, overtime-style components, commission-style percentage components, recurring/one-time components can be represented as named `PayslipComponent` rows when supplied to `POST /api/v1/payroll`. Gross pay, total deductions, net pay, source amount, calculated output, and totals are server-calculated. Negative net pay is refused. Duplicate employee+period is refused. Salary/cost allocation uses the employee's currently assigned branch at payslip creation; `Payslip.branchId` is then historical snapshot. Employee transfer does not rewrite existing payslips. Consolidated payroll totals reconcile to branch totals under `/api/v1/payroll/summary`; no interbranch payroll duplication is introduced.

Lifecycle implemented: `DRAFT → FINALIZED → PAID`. Finalization requires current `DRAFT`; `PAID` requires current `FINALIZED`, not merely payslip generation. `PAID` requires an authorized user to record payment separately in this workflow; no bank-file, external payment, or payment integration success is simulated. Finalized and paid payslips are locked against ordinary editing. `approvedAt`, `approvedById`, `paidAt`, creation audit fields, and `AuditEvent` transitions are recorded. `PayslipDocument` prints/downloads through browser print when `FINALIZED` or `PAID`, showing earnings, deductions, net pay, source calculations, branch, employee, period, status, and identity. Payslip access is organization + Head Office payroll scope; employee self-service is not implemented. Corrections after `FINALIZED` or `PAID` require a separate controlled adjustment or reversal workflow; this implementation does not permit ordinary `PATCH` reversal to `DRAFT`. Salary structure templates, recurring payroll runs, statutory deductions, employer contributions, payroll reversal posting, actual payment status verification, accounting posting, and effective-dated salary history are not implemented. Tax/contribution components must not be invented.

Payroll percentage commission uses `PayslipComponent.percentage`, with server-calculated `outputAmount` and `sourceAmount`; it does not invent bank success or statutory tax.

## Offline POS synchronization

Queued offline sales retain `clientSaleUuid`, original `offlineCreatedAt`, `shiftId`, original `branchId` when supplied by the till, branch-correct receipt reservation, original `cashierId`, items, payments, discounts, and invoice request. `clientSaleUuid` idempotency returns only a duplicate in the same branch; a retry cannot read or return another branch's sale. Concurrent duplicate insertion is rechecked. A sale cannot sync to a different branch; `input.branchId`, when present, must equal the session branch. No accidental Head Office/other-branch fallback occurs. Branch/register/POS session/warehouse context must remain stable; warehouse context is not implemented. Before applying a queued sale, normal active-branch, shift, product, customer, cashier, authorization, stock, and conflict checks are rechecked where implemented. Stock or shift conflicts are returned per sale rather than silently moving it. Repeated sync of the same `clientSaleUuid` does not duplicate sales, payments, stock, accounting, or invoice entries. Offline sync is ordered oldest first per request. Head Office synchronized/stale indicators are not complete; retry conflicts require explicit resolution.

## Audit

`AuditEvent` supports organization, optional branch, optional user, action, entity type/id, reason, JSON details, timestamp. Branch creation/update/activation/deactivation and payroll `FINALIZED` / `PAID` transitions write events. `recordAuditEvent` writes in the caller transaction when supplied. Cross-branch intervention reasons can be recorded; full logging of every cross-branch read/export/admin action, attendance/payroll input correction, stock adjustment, and transfer discrepancy resolution is not complete.

## Existing-data migration

Migration `prisma/migrations/14_multi_branch_operating_model` is additive and preserves existing records. Before production apply, back up PostgreSQL, verify no unexpected enum value conflicts, verify `branches_code` uniqueness remains intact, and check whether more than one head-office row per business would result. Run `prisma migrate status`, review `prisma migrate diff`, and apply `prisma migrate deploy`; then `prisma generate`, typecheck, tests, and build.

Legacy migration behavior:

1. Existing branches remain; no sales, stock, payments, employees, payroll, shifts, or transfers are deleted or moved. No `branch_id` on branch-owned tables is inferred anew except `payslips.branch_id`.
2. `branches.is_active=true`; contact/configuration fields default empty; `settings={}`, `modules={}`; `template_id` null. No template is invented.
3. If a business has no `is_head_office` branch, the earliest `created_at`, then id, branch is marked head office. This ordering is a one-time migration backfill only; runtime does not treat first record or name `MAIN` as scope. Operators can explicitly choose/correct `is_head_office` in a reviewed migration/maintenance step. The partial unique index requires exactly at most one; operational policy requires one.
4. Existing `payslips.branch_id` is backfilled from `employee.branch_id`, then head-office branch for unallocated rows. Because legacy employee branch assignments may have changed, exact historical branch cost center cannot always be recovered; operators must reconcile. Existing employee branch history was not recorded before this migration. `approved_at`, `approved_by_id`, `paid_at`, `components`, and branch printing retain existing values; `components` defaults `[]`; `PayslipStatus.FINALIZED` is added without rewriting existing `DRAFT`/`PAID`. Existing `PAID` payslips are not retroactively proven paid against a bank.
5. `stock_transfer_lines.quantity_received=0` except existing `RECEIVED` transfers, which are set to `quantity`. `discrepancy` defaults 0; `discrepancy_reason` null. `TransferStatus.PARTIAL` is added; existing statuses unchanged. Existing in-transit `SENT` transfers remain in transit; existing `RECEIVED`/`CANCELLED` remain historical.
6. `PaymentMethod.EFT`, `PaymentLineMethod.EFT`, `CustomerType`, customer fields, `Product.blocked`, `PosShift.closeDetails`, `Business.taxInclusive`, `Payslip.components`, and other migration 13 fields remain compatible when migration 13 has been applied.

Rollback: restore the pre-migration database backup, revert application code and generated Prisma client, and redeploy. A simple schema `DROP COLUMN` is not a safe production rollback. If testing an empty scratch database, `prisma migrate resolve` / `DROP` test databases may be used only with explicit confirmation. PostgreSQL enum value removal and `FINALIZED`/`PARTIAL` rows require restoring backup or a reviewed data migration; do not delete historical transactions. Verify payslip branch reconciliation, open transfers, head-office uniqueness, stock ledger balances, invoice/receipt sequence values, and backup restoration in staging. No rollback SQL that discards newly created operational data is supplied.

## API authorization contract

`requireSession` re-reads the active user and verifies session user/business/branch identity. `Session.businessId`, `Session.branchId`, `Session.isHeadOffice`, role, and effective permissions are checked; request `branchId` is not authorization. Branch read scope uses `resolveReadBranchScope`. Concrete `branchId` requests are checked against organization `businessId`; consolidated `all` is accepted only for Head Office reads. Writes reject `all`, omitted cross-branch targets, another `branchId`, another branch's object id, another shift/order/transfer id, another employee/customer id, inactive/ineligible branch where checked, and unauthorized payroll transitions. Public endpoints are explicitly separate and do not inherit session scope. Background synchronization preserves original branch context; it does not infer Head Office. Exports use the same scope checks as their source reports where implemented.

Representative APIs:

- `GET/POST /api/v1/branches`; `GET/PATCH /api/v1/branches/[id]`
- `GET/POST /api/v1/branch-templates`
- `GET/POST /api/v1/sales?branchId=...`; `GET /api/v1/sales/[id]`
- `GET /api/v1/reports/summary?branchId=all|id`; `GET /api/v1/reports/transactions?branchId=all|id`
- `GET /api/v1/dashboard?branchId=all|id`
- `GET /api/v1/products?branchId=...`; `GET /api/v1/inventory/overview?branchId=all|id`
- `GET /api/v1/stock/ledger?branchId=all|id`
- `GET/POST /api/v1/transfers`; `POST /api/v1/transfers/[id]/receive`; `POST /api/v1/transfers/[id]/cancel`
- `GET/POST /api/v1/payroll`; `PATCH /api/v1/payroll/[id]`; `GET /api/v1/payroll/summary`

## Automated tests and evidence

Implemented DB-free test `scripts/multi-branch-test.ts` (`npm run test:multi-branch`, included in `npm test`) checks branch isolation, injected filter rejection, consolidated read scope, explicit Head Office scope, separate Head Office payroll permission, payroll component calculations, reconciliation, employee versus branch percentage source, and Branch B independence at the scope layer. Existing navigation/RBAC tests verify Head Office payroll gating and no forbidden payroll destination for ordinary branch managers. Sales-summary, typecheck, Prisma schema validation, Prisma client generation, production build, and `prisma migrate diff --from-empty` schema SQL generation are runnable checks.

Current verified output in this environment:

```text
Back-office navigation OK: 389 checks, 32 destinations, 3 roles.
RBAC permission tests OK.
Multi-branch unit tests OK.
Sales summary tests OK.
tsc --noEmit OK
Next.js production build OK (62 routes)
Prisma schema validation OK (DATABASE_URL syntax checked; no server contacted)
```

Required multi-branch acceptance checks 1–14 are **not fully executed** because no PostgreSQL `DATABASE_URL`, running PostgreSQL server, Docker daemon, browser screenshot runner, or applied migration is available. In particular, verify on a disposable migrated database: Branch A/B separate warehouse/register alternatives (not implemented), independent stock/register/sales/shifts/payments/receipts/session cash, cross-branch denied UI/API/URL/export attempts, consolidated totals equal valid branch sums, separate source/destination transfer receipts incl. partial/discrepancy, offline retry/branch preservation, inactive branch open-session/transfer checks, payroll across branches, payroll duplicate/lock/reversal, payslip match, finalized-data migration, rollback, and desktop/mobile screenshots. Do not mark those acceptance tests passed without executing them. Actual screenshots are not included. Because warehouses and full accounting branch dimensions are not implemented, those acceptance items cannot currently pass; they are called out rather than claimed.
