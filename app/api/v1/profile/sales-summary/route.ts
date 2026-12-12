import { prisma } from "../../../../../lib/db";
import { ApiError, ok, requireSession, route } from "../../../../../lib/http";

export const GET = route(async (req) => {
  const session = await requireSession();
  const p = new URL(req.url).searchParams;
  const yearRaw = p.get("year") ?? String(new Date().getFullYear());
  const monthRaw = p.get("month") ?? null;
  if (!/^\d{4}$/.test(yearRaw)) throw new ApiError(400, "Choose a year like 2026");
  const year = Number(yearRaw);
  const month = monthRaw ? Number(monthRaw) : null;
  if (month !== null && (month < 1 || month > 12)) throw new ApiError(400, "Choose a month between 1 and 12");

  const pad = (n: number) => String(n).padStart(2, "0");
  const start = new Date(`${year}-01-01T00:00:00Z`);
  const end = new Date(`${year + 1}-01-01T00:00:00Z`);
  let gte = start;
  let lt = end;
  if (month !== null) {
    gte = new Date(`${year}-${pad(month)}-01T00:00:00Z`);
    const next = month === 12 ? new Date(`${year + 1}-01-01T00:00:00Z`) : new Date(`${year}-${pad(month + 1)}-01T00:00:00Z`);
    lt = next;
  }

  const sales = await prisma.sale.findMany({
    where: {
      branchId: session.branchId,
      cashierId: session.sub,
      status: "COMPLETED",
      createdAt: { gte, lt },
    },
    select: { id: true, receiptNumber: true, grandTotal: true, paymentMethod: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const total = sales.reduce((s, sale) => s + sale.grandTotal, 0);
  const months = new Map<string, { total: number; count: number }>();
  for (const sale of sales) {
    const key = sale.createdAt.toISOString().slice(0, 7);
    const current = months.get(key) ?? { total: 0, count: 0 };
    current.total += sale.grandTotal;
    current.count += 1;
    months.set(key, current);
  }

  return ok({
    year,
    month,
    total,
    sales: sales.slice(0, 10),
    months: [...months.entries()]
      .map(([monthKey, value]) => ({ month: monthKey, ...value }))
      .sort((a, b) => b.month.localeCompare(a.month)),
  });
});
