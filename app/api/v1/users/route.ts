import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { userCreateSchema } from "../../../../lib/schemas";
import { nextSalesCode } from "../../../../lib/sales-code";
import { can } from "../../../../lib/rbac";
import { isHeadOffice } from "../../../../lib/branch-scope";
import { makePinVerifier } from "../../../../lib/pin";

const safeUser = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  branchId: true,
  salesCode: true,
  accessRole: { select: { id: true, name: true, baseRole: true, permissions: true } },
} as const satisfies Prisma.UserSelect;

export const GET = route(async () => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");
  const rows = await prisma.user.findMany({
    where: {
      businessId: session.businessId,
      ...(isHeadOffice(session) ? {} : { branchId: session.branchId }),
    },
    select: safeUser,
    orderBy: { name: "asc" },
  });
  return ok(rows.map(({ accessRole, ...u }) => ({ ...u, roleName: (accessRole as { name: string } | null)?.name ?? u.role })));
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");
  const body = userCreateSchema.parse(await readJson(req));
  const headOffice = isHeadOffice(session);
  if (!headOffice && body.branchId !== session.branchId) throw new ApiError(403, "You can only create users for your assigned branch");
  const branch = await prisma.branch.findFirst({ where: { id: body.branchId, businessId: session.businessId }, select: { id: true } });
  if (!branch) throw new ApiError(422, "Branch not found");

  let role = body.role ?? "CASHIER";
  if (!headOffice && role === "ADMIN") throw new ApiError(403, "Only Head Office can assign administrator access");
  let accessRoleId: string | null = null;
  if (body.accessRoleId) {
    const accessRole = await prisma.roleDefinition.findFirst({
      where: { id: body.accessRoleId, businessId: session.businessId },
      select: { id: true, baseRole: true },
    });
    if (!accessRole) throw new ApiError(422, "Role not found");
      accessRoleId = accessRole.id;
      role = accessRole.baseRole;
      if (!headOffice && role === "ADMIN") throw new ApiError(403, "Only Head Office can assign administrator access");
  }

  const salesCode = await nextSalesCode(session.businessId);
  const user = await prisma.user.create({
    data: {
      businessId: session.businessId,
      branchId: branch.id,
      name: body.name,
      email: body.email.toLowerCase(),
      role,
      accessRoleId,
      salesCode,
      passwordHash: await bcrypt.hash(body.password, 12),
      pinCodeHash: body.pin ? await bcrypt.hash(body.pin, 10) : null,
      pinVerifier: body.pin ? await makePinVerifier(body.pin) : null,
    },
    select: safeUser,
  });
  return ok({ ...user, roleName: (user as { accessRole: { name: string } | null }).accessRole?.name ?? user.role }, 201);
});
