import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { customerCreateSchema } from "../../../../lib/schemas";
import { can } from "../../../../lib/rbac";
import { isHeadOffice } from "../../../../lib/branch-scope";
import { assertCustomerDiscount } from "../../../../lib/pricing";

// Active customers by default. ?includeArchived=1 adds archived ones (for the back office).
export const GET = route(async (req) => {
  const session = await requireSession();
  const params = new URL(req.url).searchParams;
  const q = params.get("q")?.trim();
  const includeArchived = params.get("includeArchived") === "1";
  return ok(
    await prisma.customer.findMany({
      where: {
        businessId: session.businessId,
        ...(includeArchived ? {} : { isArchived: false }),
        ...(isHeadOffice(session) ? {} : {
          OR: [{ branchId: session.branchId }, { branchId: null }],
        }),
        ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      },
      orderBy: { name: "asc" },
      take: 200,
    }),
  );
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageCustomers(session)) throw new ApiError(403, "Forbidden");
  const body = customerCreateSchema.parse(await readJson(req));
  const discountKind = body.discountKind ?? null;
  const discountValue = discountKind ? (body.discountValue ?? 0) : 0;
  assertCustomerDiscount(discountKind, discountValue);
  const headOffice = isHeadOffice(session);
  const requestedBranchId = body.branchId || null;
  if (!headOffice && requestedBranchId && requestedBranchId !== session.branchId) throw new ApiError(403, "You can only create customers for your assigned branch");
  const branchId = headOffice ? requestedBranchId : session.branchId;
  if (branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId: session.businessId }, select: { id: true } });
    if (!branch) throw new ApiError(422, "Branch not found");
  }
  return ok(
    await prisma.customer.create({
      data: {
        businessId: session.businessId,
        name: body.name,
        phone: body.phone ?? null,
        email: body.email ?? null,
        taxId: body.taxId ?? null,
        customerType: body.customerType,
        branchId,
        creditLimit: body.creditLimit ?? 0,
        discountKind,
        discountValue,
      },
    }),
    201,
  );
});
