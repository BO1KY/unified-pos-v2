import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { productCreateSchema } from "../../../../lib/schemas";
import { productDto } from "../../../../lib/dto";
import { can } from "../../../../lib/rbac";
import { resolveReadBranchScope } from "../../../../lib/branch-scope";

export const GET = route(async (req) => {
  const session = await requireSession();
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const barcode = url.searchParams.get("barcode")?.trim();
  const includeInactive = url.searchParams.get("active") === "all";
  const scope = resolveReadBranchScope(session, url.searchParams.get("branchId"));

  const products = await prisma.product.findMany({
    where: {
      businessId: session.businessId,
      ...(includeInactive ? {} : { isActive: true }),
      ...(barcode ? { barcode } : {}),
      ...(q
        ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] }
        : {}),
    },
    orderBy: { name: "asc" },
    take: 2000,
    include: { stock: { where: scope.branchId ? { branchId: scope.branchId } : {} } },
  });
  return ok(products.map((p) => productDto(p, session.role, p.stock[0]?.quantity ?? 0)));
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageProducts(session)) throw new ApiError(403, "Forbidden");
  const body = productCreateSchema.parse(await readJson(req));
  const product = await prisma.product.create({ data: { ...body, businessId: session.businessId } });
  return ok(productDto(product, session.role), 201);
});
