import { isHeadOffice } from "../../../../../lib/branch-scope";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, requireSession, route } from "../../../../../lib/http";

export const GET = route(async (req) => {
  const session = await requireSession();
  if (!isHeadOffice(session)) throw new ApiError(403, "Forbidden");
  const p = new URL(req.url).searchParams;
  const branchId = p.get("branchId") && p.get("branchId") !== "all" ? p.get("branchId")! : null;
  const stock = await prisma.productStock.findMany({
    where: {
      ...(branchId ? { branchId } : {}),
      product: { businessId: session.businessId },
      branch: { businessId: session.businessId },
    },
    include: {
      branch: { select: { id: true, name: true, code: true } },
      product: { select: { id: true, name: true, sku: true, costPrice: true, lowStockThreshold: true, trackInventory: true, isActive: true } },
    },
  });
  const rows = stock.map((s) => ({
    branchId: s.branchId,
    branchName: s.branch.name,
    branchCode: s.branch.code,
    productId: s.productId,
    productName: s.product.name,
    sku: s.product.sku,
    quantity: s.quantity,
    unitCost: s.product.costPrice,
    valuation: s.quantity * s.product.costPrice,
    lowStockThreshold: s.product.lowStockThreshold,
    isLowStock: s.product.trackInventory && s.quantity <= s.product.lowStockThreshold,
  }));
  const consolidatedMap = new Map<string, { productId: string; productName: string; sku: string; quantity: number; valuation: number; unitCost: number }>();
  for (const row of rows) {
    const current = consolidatedMap.get(row.productId) ?? { productId: row.productId, productName: row.productName, sku: row.sku, quantity: 0, valuation: 0, unitCost: row.unitCost };
    current.quantity += row.quantity;
    current.valuation += row.valuation;
    consolidatedMap.set(row.productId, current);
  }
  return ok({
    rows,
    byBranch: rows,
    consolidated: [...consolidatedMap.values()].sort((a, b) => a.productName.localeCompare(b.productName)),
    totalValuation: rows.reduce((sum, row) => sum + row.valuation, 0),
  });
});
