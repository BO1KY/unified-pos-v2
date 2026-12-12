import type { Prisma } from "@prisma/client";
import { recordAuditEvent } from "../../../../../lib/audit";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { can } from "../../../../../lib/rbac";
import { branchUpdateSchema } from "../../../../../lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

const branchFields = {
  id: true,
  code: true,
  name: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  managerName: true,
  isActive: true,
  isHeadOffice: true,
  settings: true,
  modules: true,
  templateId: true,
  createdAt: true,
} as const;

export const GET = route<Ctx>(async (_req, { params }) => {
  const session = await requireSession();
  const { id } = await params;
  if (session.branchId !== id && session.isHeadOffice !== true) throw new ApiError(403, "You can only access your assigned branch");
  const branch = await prisma.branch.findFirst({ where: { id, businessId: session.businessId }, select: branchFields });
  if (!branch) throw new ApiError(404, "Branch not found");
  return ok(branch);
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageBranches(session)) throw new ApiError(403, "Forbidden");
  const { id } = await params;
  const body = branchUpdateSchema.parse(await readJson(req));

  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.branch.findFirst({ where: { id, businessId: session.businessId }, select: { id: true, isActive: true, isHeadOffice: true, name: true } });
    if (!current) throw new ApiError(404, "Branch not found");

    if (body.templateId) {
      const template = await tx.branchTemplate.findFirst({ where: { id: body.templateId, businessId: session.businessId }, select: { id: true } });
      if (!template) throw new ApiError(422, "Branch template not found");
    }

    if (body.isActive === false) {
      if (current.isHeadOffice) throw new ApiError(422, "The head-office branch cannot be deactivated");
      const [openShifts, pendingTransfers, pendingPurchasing, openStocktakes] = await Promise.all([
        tx.posShift.count({ where: { branchId: id, status: "OPEN" } }),
        tx.stockTransfer.count({ where: { status: { in: ["SENT", "PARTIAL"] }, OR: [{ fromBranchId: id }, { toBranchId: id }] } }),
        tx.purchaseOrder.count({ where: { branchId: id, status: { in: ["DRAFT", "ORDERED", "PARTIAL"] } } }),
        tx.stocktake.count({ where: { branchId: id, status: "OPEN" } }),
      ]);
      if (openShifts + pendingTransfers + pendingPurchasing + openStocktakes > 0) {
        throw new ApiError(409, "Close open POS sessions, pending transfers, purchasing and stocktakes before deactivating this branch", {
          openShifts,
          pendingTransfers,
          pendingPurchasing,
          openStocktakes,
        });
      }
    }

    const data: Prisma.BranchUpdateInput = {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.address !== undefined ? { address: body.address } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
      ...(body.contactName !== undefined ? { contactName: body.contactName } : {}),
      ...(body.managerName !== undefined ? { managerName: body.managerName } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      ...(body.templateId !== undefined ? { template: body.templateId ? { connect: { id: body.templateId } } : { disconnect: true } } : {}),
      ...(body.settings !== undefined ? { settings: body.settings as Prisma.InputJsonValue } : {}),
      ...(body.modules !== undefined ? { modules: body.modules as Prisma.InputJsonValue } : {}),
    };

    const branch = await tx.branch.update({ where: { id }, data, select: branchFields });
    await recordAuditEvent({
      session: { ...session, businessId: session.businessId, sub: session.sub },
      branchId: id,
      action: body.isActive === false ? "BRANCH_DEACTIVATED" : body.isActive === true ? "BRANCH_ACTIVATED" : "BRANCH_UPDATED",
      entityType: "Branch",
      entityId: id,
      reason: body.reason ?? null,
      details: { changedFields: Object.keys(body).filter((k) => k !== "reason") },
      client: tx,
    });
    return branch;
  });
  return ok(updated);
});
