# Back-office guide

This is the staff guide to the back office at `/app/back-office`. The touch till is separate at `/app/pos`.

## Signing in

Use the email and password from your administrator at `/login`. Cashiers normally go straight to the till; managers and admins open the back office. The menu only shows what your role can use, and a page you cannot use sends you back to Overview.

## Finding your way

The sidebar lists ten areas:

**Overview · Sales & POS · Inventory · Purchasing · Customers & CRM · Accounting · Reports · Projects · Staff · Settings**

- Open an area to see its pages underneath. Only the current area stays expanded.
- The page heading and breadcrumb at the top show where you are.
- On a phone, tap the menu button; the same list opens in a drawer.
- Local tabs inside a page (for example Pipeline and Activities in the CRM) change the view but not the URL.
- Old bookmarked links such as `/app/back-office/parties` redirect to their new pages.

## Overview

The dashboard summarises the trading period: revenue, takings, profit, recent sales and stock warnings. Cashiers see a reduced version without cost or profit figures.

## Sales & POS

### Receipts & refunds

- Set a date range, filter by status or search for a receipt.
- Open a sale to see items, payments, customer and totals.
- Reprint or email a receipt when the till is not to hand.
- **Refund** a sale: managers and admins only. Choose quantities and a payment method, and give a reason. Refunds return stock and adjust customer credit. You cannot refund more than remains unrefunded.
- **Void** a completed sale before anything is refunded. A reason is required. Stock is returned and customer credit is reversed.

### Shifts & cash-up

- See the open shift, its sales and cash movements.
- Print the X report during the shift. Cashiers see totals but not the expected cash, so the closing count stays blind.
- Record cash paid in or out with a reason.
- Close the shift by counting the drawer. The Z report stores the final figures and cannot change afterwards.

## Inventory

### Products & categories

- Search, export to CSV and print shelf labels.
- Managers and admins can add or edit products, set prices and cost, tax rate, minimum stock and website visibility, import a CSV and manage categories.
- Cashiers can browse the catalogue and export it, but cannot change it.

### Stock adjustments

Use this for stock found, damaged, returned to a supplier or otherwise corrected. Choose a movement type and quantity, and add a note. Every change is written to the stock ledger. Adjustments cannot take stock below zero.

### Stocktakes

1. Start a count for your branch.
2. Count products. Expected quantities are hidden unless you choose to show them.
3. Enter counted quantities and complete the count. Each difference becomes an adjustment.
4. Products you did not count are left unchanged.

Finish counts during a quiet period: sales made while the count is open appear as variance.

### Transfers

Create a transfer, choose the destination branch and quantities. The sending branch's stock leaves immediately. The receiving branch adds it when it receives the transfer. You can cancel a transfer until it is received. Transfers are received in full; a shortfall found at the destination is corrected with a stocktake there.

### Stock ledger

Every sale, refund, void, purchase receipt, adjustment, stocktake and transfer is listed with its movement. Filter by date and export to CSV.

## Purchasing

### Purchase orders

- Create an order for a supplier with products and quantities.
- Send it to record that it was placed.
- Receive all or part of it. Receiving adds stock at the order's unit cost and updates the product cost.
- Close an order short when the supplier will not deliver the rest, or cancel it before anything arrives.

### Suppliers

Add and edit suppliers, and archive suppliers you no longer use. Archived suppliers keep their order history.

## Customers & CRM

### Customers

- Add customers with a credit limit (0 means cash only), default discount, phone, email and address.
- Search, edit, archive or restore. A customer who still owes money cannot be archived.
- Open a **statement** to see purchases and payments on account.
- Take payments on account from the till, not from this page.

### CRM pipeline

- **Pipeline** lists leads by stage with value and probability.
- Open a lead to edit details, log calls, meetings and to-dos, and move it through the stages.
- Mark a lead won and convert it into a customer without retyping.
- **Activities** shows open and overdue follow-ups.

### Website enquiries

Messages sent through the public website contact form are stored here even if email is not configured.

## Accounting

- **Journal entries** record balanced debits and credits. Reverse an entry to correct it; the reversal is a separate entry.
- **Chart of accounts** holds the business accounts. Install the standard chart once if the list is empty, then add or archive accounts as needed.
- **Financial reports** produce a trial balance, profit and loss, balance sheet and account ledger for a date range.
- **Expenses** record spending by category with a separate tax part. Managers and admins record; only admins delete.

POS sales and expenses are not posted to the general ledger automatically yet. The reports are accurate for entries and expenses recorded in Accounting.

## Reports

Choose a date preset or custom range and a branch, then review sales totals and trends. Export the report to CSV or PDF. Cost and profit figures are hidden from cashiers.

## Projects

Create projects with dates, status and an owner. Add tasks, set priority, status, assignee and due date, and update them as work progresses.

## Staff

These pages are for people and access. Business-wide rules are in Settings.

### Staff directory

Employee records: name, department, job title, start date, status and optional linked login. Managers and admins.

### Attendance

Everyone can check in and out. Cashiers see their own records; managers and admins see the team and hours worked.

### Leave requests

Everyone can request leave and see their balance. Managers and admins approve or refuse, and a refusal needs a reason.

### Roles & permissions

A read-only table generated from the actual server policy. It shows what Admin, Manager and Cashier can do. To change a person's access, change their role in User accounts; the change applies at their next sign-in.

### User accounts

Administrators only.

- Create an account with name, email, password, role, branch and optional 4-6 digit till PIN.
- Edit name, role, branch, active status, password or PIN.
- Deactivating an account blocks new sign-ins and till PIN use. You cannot deactivate or demote your own account.
- Give the admin role only to people who should change business-wide settings.

## Settings

Managers can open most settings pages in read-only mode. Admins can change them. Email & integrations is administrator-only.

- **Organization**: business name, tax ID, currency symbol, default tax, time zone, contact details, website tagline and about text, logo, font and brand colour. Brand colour changes the POS, back office and website after the next page load.
- **Branches & stores**: branch list and short codes. Admins add branches. Staff sell from their assigned branch and reports can combine or separate branches.
- **POS & receipts**: receipt font, 58/80 mm paper, header, footer and auto-print, with a live preview. **Print test receipt** checks the printer set-up.
- **Inventory rules**: whether the till may keep selling when stock runs out. Online sales can be refused; offline sales are always kept.
- **Email & integrations**: shows whether SMTP is configured and sends a test message. SMTP secrets are set on the server, not in this page.
- **Security**: allows cashier PIN switching while offline. It is off by default; read the warning before turning it on.

## Till notes staff should know

- The back office is not the till. Sales, shift open/close, cash movement and account payments happen at `/app/pos`.
- Refunds and voids need a manager, an open shift and a reason.
- Offline sales are queued on the till and sync when it reconnects. Receipt numbers may show gaps where reserved blocks went unused.
- Cash in/out, X reports and closing a shift need a connection.
- The browser print dialog chooses the printer. Set the paper size to match Settings → POS & receipts and margins to none.

## If something looks wrong

- Check the date range and branch filter first; most "missing" figures are filtered out.
- Look in the stock ledger for the movement that changed a quantity.
- Check the shift is open before taking account payments or refunds.
- Ask an admin to review the role under Staff → User accounts if a page is missing from the menu.
- For server-level problems, see [operations.md](operations.md).
