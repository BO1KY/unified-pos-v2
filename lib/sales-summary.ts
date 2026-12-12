export type SaleSummaryRow = { createdAt: string; grandTotal: number };

export function totalsForYear(sales: SaleSummaryRow[], year: number): { total: number; count: number } {
  const prefix = `${year}-`;
  let total = 0;
  let count = 0;
  for (const sale of sales) {
    if (sale.createdAt.startsWith(prefix)) {
      total += sale.grandTotal;
      count += 1;
    }
  }
  return { total, count };
}

export function monthlyTotals(sales: SaleSummaryRow[], year: number): { month: string; total: number; count: number }[] {
  const prefix = `${year}-`;
  const months = new Map<string, { total: number; count: number }>();
  for (const sale of sales) {
    if (!sale.createdAt.startsWith(prefix)) continue;
    const month = sale.createdAt.slice(0, 7);
    const current = months.get(month) ?? { total: 0, count: 0 };
    current.total += sale.grandTotal;
    current.count += 1;
    months.set(month, current);
  }
  return [...months.entries()]
    .map(([month, value]) => ({ month, ...value }))
    .sort((a, b) => b.month.localeCompare(a.month));
}
