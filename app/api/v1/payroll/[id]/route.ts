import { z } from "zod";
import { Prisma, PayslipStatus } from "@prisma/client";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { can } from "../../../../../lib/rbac";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.managePayroll(session)) throw new ApiError(403, "Forbidden");

  const { id } = await params;
  const body = z.object({
    status: z.nativeEnum(PayslipStatus),
    notes: z.string().trim().max(500).optional().nullable(),
  }).parse(await readJson(req));

  const payslip = await prisma.payslip.findUnique({
    where: { id },
    select: { id: true, businessId: true, status: true },
  });
  if (!payslip || payslip.businessId !== session.businessId) throw new ApiError(404, "Payslip not found");

  const updated = await prisma.payslip.update({
    where: { id },
    data: {
      status: body.status,
      ...(body.status === "PAID" ? { paidAt: new Date() } : { paidAt: null }),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
    },
    select: { id: true, status: true, paidAt: true, notes: true },
  });
  return ok(updated);
});
