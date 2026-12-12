import { prisma } from "../../../../../lib/db";
import { ApiError, ok, requireSession, route } from "../../../../../lib/http";
import { can } from "../../../../../lib/rbac";
import { isHeadOffice } from "../../../../../lib/branch-scope";

type Ctx = { params: Promise<{ id: string }> };

// Removes a mistaken expense. Only admins can do this, so the record of spending cannot be quietly edited away.
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const session = await requireSession();
  if (!can.manageBusiness(session)) throw new ApiError(403, "Forbidden");
  const { id } = await params;
  const existing = await prisma.expense.findFirst({
    where: { id, branch: { businessId: session.businessId }, ...(isHeadOffice(session) ? {} : { branchId: session.branchId }) },
    select: { id: true },
  });
  if (!existing) throw new ApiError(404, "Expense not found");
  await prisma.expense.delete({ where: { id } });
  return ok({ deleted: true });
});
