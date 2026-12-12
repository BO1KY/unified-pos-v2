import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { shiftOpenSchema } from "../../../../lib/schemas";
import { currentOpenShift } from "../../../../lib/sales";
import { resolveReadBranchScope } from "../../../../lib/branch-scope";

export const GET = route(async (req) => {
  const session = await requireSession(["ADMIN", "MANAGER"]);
  const p = new URL(req.url).searchParams;
  const scope = resolveReadBranchScope(session, p.get("branchId"));
  return ok(await prisma.posShift.findMany({
    where: { ...(scope.branchId ? { branchId: scope.branchId } : {}), branch: { businessId: session.businessId } },
    orderBy: { openedAt: "desc" },
    take: 100,
  }));
});

// Opens a register shift. Sales cannot be processed without one.
export const POST = route(async (req) => {
  const session = await requireSession();
  const { openingFloat } = shiftOpenSchema.parse(await readJson(req));
  const branch = await prisma.branch.findFirst({ where: { id: session.branchId, businessId: session.businessId }, select: { isActive: true } });
  if (!branch?.isActive) throw new ApiError(422, "This branch is inactive");
  if (await currentOpenShift(session.branchId)) throw new ApiError(409, "A shift is already open on this register");
  const shift = await prisma.posShift.create({
    data: { branchId: session.branchId, openedById: session.sub, openingFloat },
  });
  return ok(shift, 201);
});
