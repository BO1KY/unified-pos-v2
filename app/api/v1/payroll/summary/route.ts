import { prisma } from "../../../../../lib/db";
import { ApiError, ok, requireSession, route } from "../../../../../lib/http";
import { can } from "../../../../../lib/rbac";

export const GET = route(async (req) => {
  const session = await requireSession();
  if (!can.manageCentralPayroll(session)) throw new ApiError(403, "Forbidden");
  const p = new URL(req.url).searchParams;
  const periodMonth = p.get("periodMonth") ?? undefined;
  const branchId = p.get("branchId") && p.get("branchId") !== "all" ? p.get("branchId")! : null;
  const rows = await prisma.payslip.findMany({
    where: {
      businessId: session.businessId,
      ...(periodMonth ? { periodMonth } : {}),
      ...(branchId ? { branchId } : {}),
    },
    select: {
      id: true,
      branchId: true,
      grossPay: true,
      deductions: true,
      netPay: true,
      status: true,
      branch: { select: { id: true, name: true, code: true } },
    },
  });
  const empty = { transactions: 0, grossPay: 0, deductions: 0, netPay: 0 };
  const add = (target: typeof empty, row: (typeof rows)[number]) => {
    target.transactions += 1;
    target.grossPay += row.grossPay;
    target.deductions += row.deductions;
    target.netPay += row.netPay;
    return target;
  };
  const byBranchMap = new Map<string, typeof empty & { branchId: string | null; branchName: string; branchCode: string | null }>();
  for (const row of rows) {
    const key = row.branchId ?? "unallocated";
    const current = byBranchMap.get(key) ?? { ...empty, branchId: row.branchId, branchName: row.branch?.name ?? "Unallocated", branchCode: row.branch?.code ?? null };
    add(current, row);
    byBranchMap.set(key, current);
  }
  const totals = rows.reduce((sum, row) => add(sum, row), { ...empty });
  return ok({ totals, byBranch: [...byBranchMap.values()].sort((a, b) => a.branchName.localeCompare(b.branchName)), branchFilter: branchId, periodMonth });
});
