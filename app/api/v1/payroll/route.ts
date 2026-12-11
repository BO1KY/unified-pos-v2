import { z } from "zod";
import { Prisma, PayslipStatus } from "@prisma/client";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { can } from "../../../../lib/rbac";

type Ctx = { params: Promise<{ id: string }> };

const periodMonth = z.string().regex(/^\d{4}-\d{2}$/, "Use a month like 2026-12");
const cents = z.number().int().nonnegative();

export const GET = route(async (req) => {
  const session = await requireSession();
  if (!can.managePayroll(session)) throw new ApiError(403, "Forbidden");

  const p = new URL(req.url);
  if (p.searchParams.get("employees") === "1") {
    const employees = await prisma.employee.findMany({
      where: { businessId: session.businessId, isActive: true },
      select: { id: true, name: true, salary: true },
      orderBy: { name: "asc" },
    });
    return ok(employees);
  }

  const period = p.searchParams.get("periodMonth") ?? undefined;
  const payslips = await prisma.payslip.findMany({
    where: { businessId: session.businessId, ...(period ? { periodMonth: period } : {}) },
    include: { employee: { select: { id: true, name: true, jobTitle: true } }, createdBy: { select: { id: true, name: true } } },
    orderBy: { periodMonth: "desc" },
    take: 200,
  });
  return ok(payslips);
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.managePayroll(session)) throw new ApiError(403, "Forbidden");

  const body = z.object({
    employeeId: z.string().min(1),
    periodMonth,
    grossPay: cents,
    deductions: cents.default(0),
    notes: z.string().trim().max(500).optional().nullable(),
  }).parse(await readJson(req));

  const employee = await prisma.employee.findFirst({
    where: { id: body.employeeId, businessId: session.businessId, isActive: true },
    select: { id: true, name: true },
  });
  if (!employee) throw new ApiError(422, "Choose an active employee from this business");

  const netPay = body.grossPay - body.deductions;
  if (netPay < 0) throw new ApiError(422, "Deductions cannot be more than gross pay");

  const payslip = await prisma.payslip.create({
    data: {
      businessId: session.businessId,
      employeeId: employee.id,
      periodMonth: body.periodMonth,
      grossPay: body.grossPay,
      deductions: body.deductions,
      netPay,
      notes: body.notes ?? null,
      createdById: session.sub,
    },
    include: { employee: { select: { id: true, name: true } }, createdBy: { select: { id: true, name: true } } },
  });
  return ok(payslip, 201);
});
