import { z } from "zod";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { can } from "../../../../lib/rbac";
import {
  calculateComponentAmount,
  componentSourceAmount,
  summarizeComponents,
  type PayslipComponent,
} from "../../../../lib/payroll";

const periodMonth = z.string().regex(/^\d{4}-\d{2}$/, "Use a month like 2026-12");
const cents = z.number().int().nonnegative();

const componentSchema = z.object({
  name: z.string().trim().min(1).max(120),
  kind: z.enum(["EARNING", "DEDUCTION"]),
  calculation: z.enum(["FIXED", "PERCENTAGE"]),
  amount: cents.optional(),
  percentage: z.number().nonnegative().max(100_000).optional(),
  salesScope: z.enum(["EMPLOYEE", "BRANCH"]).optional().default("EMPLOYEE"),
}).superRefine((v, ctx) => {
  if (v.calculation === "PERCENTAGE" && v.percentage === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Percentage is required", path: ["percentage"] });
  }
});

function periodRange(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(Date.UTC(y, m - 1, 1)), end: new Date(Date.UTC(y, m, 1)) };
}

export const GET = route(async (req) => {
  const session = await requireSession();
  if (!can.manageCentralPayroll(session)) throw new ApiError(403, "Forbidden");

  const p = new URL(req.url);

  if (p.searchParams.get("employees") === "1") {
    const employees = await prisma.employee.findMany({
      where: { businessId: session.businessId, isActive: true },
      select: {
        id: true,
        name: true,
        salary: true,
        branchId: true,
        department: true,
        jobTitle: true,
        user: { select: { branchId: true, salesCode: true } },
      },
      orderBy: { name: "asc" },
    });
    return ok(employees);
  }

  const period = p.searchParams.get("periodMonth") ?? undefined;
  const payslips = await prisma.payslip.findMany({
    where: { businessId: session.businessId, ...(period ? { periodMonth: period } : {}) },
    include: {
      employee: {
        select: {
          id: true,
          name: true,
          jobTitle: true,
          department: true,
          branchId: true,
          user: { select: { branchId: true, salesCode: true } },
        },
      },
      branch: { select: { id: true, name: true, code: true } },
      createdBy: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
    },
    orderBy: { periodMonth: "desc" },
    take: 200,
  });
  return ok(payslips);
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageCentralPayroll(session)) throw new ApiError(403, "Forbidden");

  const body = z.object({
    employeeId: z.string().min(1),
    periodMonth,
    components: z.array(componentSchema).min(1).max(50).optional(),
    grossPay: cents.optional(),
    deductions: cents.optional(),
    notes: z.string().trim().max(500).optional().nullable(),
  }).parse(await readJson(req));

  const employee = await prisma.employee.findFirst({
    where: { id: body.employeeId, businessId: session.businessId, isActive: true },
    select: { id: true, name: true, salary: true, userId: true, branchId: true, user: { select: { branchId: true } } },
  });
  if (!employee) throw new ApiError(422, "Choose an active employee from this business");
  const duplicate = await prisma.payslip.findUnique({
    where: { employeeId_periodMonth: { employeeId: employee.id, periodMonth: body.periodMonth } },
    select: { id: true },
  });
  if (duplicate) throw new ApiError(409, "A payslip already exists for this employee and pay period");

  const { start, end } = periodRange(body.periodMonth);
  const branchId = employee.branchId ?? employee.user?.branchId ?? session.branchId;
  const [employeeSalesRow, branchSalesRow] = await Promise.all([
    employee.userId
      ? prisma.sale.aggregate({
          where: { status: "COMPLETED", createdAt: { gte: start, lt: end }, branchId, cashierId: employee.userId },
          _sum: { grandTotal: true },
        })
      : null,
    prisma.sale.aggregate({
      where: { status: "COMPLETED", createdAt: { gte: start, lt: end }, branchId },
      _sum: { grandTotal: true },
    }),
  ]);
  const employeeSales = employeeSalesRow?._sum.grandTotal ?? 0;
  const branchSales = branchSalesRow._sum.grandTotal ?? 0;

  let inputComponents: PayslipComponent[];
  if (body.components && body.components.length > 0) {
    inputComponents = body.components.map((c) => ({ ...c, outputAmount: 0 }));
  } else if ((body.grossPay ?? 0) > 0 || (body.deductions ?? 0) > 0) {
    inputComponents = [{ name: "Basic salary", kind: "EARNING", calculation: "FIXED", amount: body.grossPay ?? 0, outputAmount: body.grossPay ?? 0 }];
    if ((body.deductions ?? 0) > 0) inputComponents.push({ name: "Deduction", kind: "DEDUCTION", calculation: "FIXED", amount: body.deductions ?? 0, outputAmount: body.deductions ?? 0 });
  } else {
    inputComponents = [{ name: "Basic salary", kind: "EARNING", calculation: "FIXED", amount: employee.salary, outputAmount: employee.salary }];
  }

  const components = inputComponents.map((c) => {
    const sourceAmount = componentSourceAmount(c, employeeSales, branchSales);
    const outputAmount = calculateComponentAmount(c, sourceAmount);
    return { ...c, outputAmount, sourceAmount };
  });
  const totals = summarizeComponents(components);
  if (totals.netPay < 0) throw new ApiError(422, "Deductions cannot be more than gross pay");

  const payslip = await prisma.payslip.create({
    data: {
        businessId: session.businessId,
        employeeId: employee.id,
        branchId,
        periodMonth: body.periodMonth,
      grossPay: totals.grossPay,
      deductions: totals.deductions,
      netPay: totals.netPay,
      components: components as unknown as object,
      notes: body.notes ?? null,
      createdById: session.sub,
    },
    include: { employee: { select: { id: true, name: true } }, createdBy: { select: { id: true, name: true } } },
  });
  return ok(payslip, 201);
});
