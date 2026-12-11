import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { cookies } from "next/headers";
import { REFRESH_COOKIE, issueSession } from "../../../../lib/sessions";

export const GET = route(async () => {
  const session = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true, name: true, email: true, role: true, isActive: true, branchId: true, salesCode: true,
      accessRole: { select: { id: true, name: true, baseRole: true, permissions: true } },
      employeeProfile: { select: { id: true, name: true, jobTitle: true, department: true, salary: true, isActive: true } },
    },
  });
  if (!user) throw new ApiError(401, "Not authenticated");

  const recentSales = await prisma.sale.findMany({
    where: { branchId: session.branchId, cashierId: session.sub },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, receiptNumber: true, grandTotal: true, paymentMethod: true, createdAt: true, status: true },
  });
  return ok({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleName: user.accessRole?.name ?? user.role,
    permissions: user.accessRole?.permissions ?? [],
    salesCode: user.salesCode,
    branchId: user.branchId,
    employee: user.employeeProfile ? {
      id: user.employeeProfile.id,
      name: user.employeeProfile.name,
      jobTitle: user.employeeProfile.jobTitle,
      salary: user.employeeProfile.salary,
      isActive: user.employeeProfile.isActive,
    } : null,
    recentSales,
  });
});

export const PATCH = route(async (req) => {
  const session = await requireSession();
  const body = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8),
    confirmPassword: z.string().min(1),
  }).refine((v) => v.newPassword === v.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] }).parse(await readJson(req));

  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { id: true, passwordHash: true } });
  if (!user) throw new ApiError(401, "Not authenticated");
  if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw new ApiError(403, "Current password is incorrect");

  const store = await cookies();
  const raw = store.get(REFRESH_COOKIE)?.value;
  await prisma.refreshToken.updateMany({ where: { userId: session.sub, revokedAt: null }, data: { revokedAt: new Date() } });
  await prisma.user.update({ where: { id: session.sub }, data: { passwordHash: await bcrypt.hash(body.newPassword, 12) } });
  const full = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { id: true, name: true, email: true, role: true, businessId: true, branchId: true, salesCode: true, accessRole: { select: { name: true, permissions: true } } },
  });
  if (!full) throw new ApiError(401, "Not authenticated");
  return issueSession(ok({ id: full.id, name: full.name, email: full.email, role: full.role, salesCode: full.salesCode }), {
    id: full.id,
    name: full.name,
    role: full.role,
    businessId: full.businessId,
    branchId: full.branchId,
    salesCode: full.salesCode,
    accessRole: full.accessRole ? { name: full.accessRole.name, permissions: full.accessRole.permissions } : null,
  }, raw);
});
