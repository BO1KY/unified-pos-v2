import { z } from "zod";
import { PayslipStatus } from "@prisma/client";
import { recordAuditEvent } from "../../../../../lib/audit";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { can } from "../../../../../lib/rbac";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageCentralPayroll(session)) throw new ApiError(403, "Forbidden");

  const { id } = await params;
  const body = z.object({
    status: z.nativeEnum(PayslipStatus),
    notes: z.string().trim().max(500).optional().nullable(),
    reason: z.string().trim().max(500).optional().nullable(),
  }).parse(await readJson(req));

  const payslip = await prisma.payslip.findUnique({
    where: { id },
    select: { id: true, businessId: true, status: true, branchId: true },
  });
  if (!payslip || payslip.businessId !== session.businessId) throw new ApiError(404, "Payslip not found");

  if (payslip.status === "PAID") throw new ApiError(409, "Paid payslips are locked; use a controlled correction or reversal");
  if (payslip.status === "FINALIZED" && body.status !== "PAID") throw new ApiError(409, "Finalized payslips are locked; use a controlled correction or reversal");
  if (body.status === "DRAFT") throw new ApiError(422, "A payslip cannot return to draft");
  if (body.status === "FINALIZED" && payslip.status !== "DRAFT") throw new ApiError(409, "Only a draft payslip can be finalized");
  if (body.status === "PAID" && payslip.status !== "FINALIZED") throw new ApiError(409, "Only a finalized payslip can be marked paid; generation does not mark payment");
  if (body.status === payslip.status) throw new ApiError(409, "No status change requested");

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.payslip.update({
      where: { id },
      data: {
        status: body.status,
        ...(body.status === "PAID" ? { paidAt: new Date() } : {}),
        ...(body.status === "FINALIZED" ? { approvedAt: new Date(), approvedById: session.sub } : {}),
        ...(body.notes !== undefined && payslip.status === "DRAFT" ? { notes: body.notes } : {}),
      },
      select: { id: true, status: true, paidAt: true, approvedAt: true, approvedById: true, notes: true },
    });
    await recordAuditEvent({
      session: { ...session, businessId: session.businessId, sub: session.sub },
      branchId: payslip.branchId,
      action: body.status === "FINALIZED" ? "PAYROLL_FINALIZED" : "PAYROLL_PAID",
      entityType: "Payslip",
      entityId: id,
      reason: body.reason ?? null,
      details: { from: payslip.status, to: body.status },
      client: tx,
    });
    return result;
  });
  return ok(updated);
});
