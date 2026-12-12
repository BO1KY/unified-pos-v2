import { monthlyTotals, totalsForYear } from "../lib/sales-summary";

const sales = [
  { createdAt: "2026-01-15T10:00:00Z", grandTotal: 1000 },
  { createdAt: "2026-01-20T10:00:00Z", grandTotal: 500 },
  { createdAt: "2026-02-05T10:00:00Z", grandTotal: 2000 },
  { createdAt: "2025-12-31T10:00:00Z", grandTotal: 99999 },
  { createdAt: "2027-01-01T10:00:00Z", grandTotal: 88888 },
];

let failures = 0;
function check(condition: boolean, message: string) {
  if (!condition) {
    failures++;
    console.error(`FAIL: ${message}`);
  }
}

const year2026 = totalsForYear(sales, 2026);
check(year2026.total === 3500, `Year 2026 total should be 3500, got ${year2026.total}`);
check(year2026.count === 3, `Year 2026 count should be 3, got ${year2026.count}`);

const months = monthlyTotals(sales, 2026);
check(months.length === 2, `Should have 2 months, got ${months.length}`);
check(months[0].month === "2026-02" && months[0].total === 2000, "February should be first");
check(months[1].month === "2026-01" && months[1].total === 1500, "January should be second");

if (failures > 0) {
  console.error(`\nSales summary test failed: ${failures} check(s)`);
  process.exit(1);
}
console.log("Sales summary tests OK.");
