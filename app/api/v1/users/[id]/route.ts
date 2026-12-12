import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { userUpdateSchema } from "../../../../../lib/schemas";
import { can } from "../../../../../lib/rbac";
import { isHeadOffice } from "../../../../../lib/branch-scope";
import { makePinVerifier } from "../../../../../lib/pin";

type Ctx = { params: Promise<{ id: string }> };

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

export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");
  const headOffice = isHeadOffice(session);

  const { id } = await params;
  const body = userUpdateSchema.parse(await readJson(req));
  const existing = await prisma.user.findUnique({
    where: { id },
    select: { id: true, businessId: true, branchId: true, role: true, isActive: true, accessRoleId: true },
  });
  if (!existing || existing.businessId !== session.businessId) throw new ApiError(404, "User not found");
  if (!headOffice && existing.branchId !== session.branchId) throw new ApiError(403, "User belongs to another branch");
  if (!headOffice && body.branchId !== undefined && body.branchId !== session.branchId) throw new ApiError(403, "You can only assign users to your assigned branch");

  if (id === session.sub && !existing.isActive) throw new ApiError(409, "Cannot deactivate your own account");

  let targetRole = existing.role;
  let targetAccessRoleId: string | null = existing.accessRoleId ?? null;
  if (body.accessRoleId !== undefined) {
    if (body.accessRoleId) {
      const accessRole = await prisma.roleDefinition.findFirst({
        where: { id: body.accessRoleId, businessId: session.businessId },
        select: { id: true, baseRole: true },
      });
      if (!accessRole) throw new ApiError(422, "Role not found");
      targetAccessRoleId = accessRole.id;
      targetRole = accessRole.baseRole;
    } else {
      targetAccessRoleId = null;
      if (body.role) targetRole = body.role;
    }
  } else if (body.role) {
    targetRole = body.role;
  }

  if (!headOffice && targetRole === "ADMIN") throw new ApiError(403, "Only Head Office can assign administrator access");
  if (id === session.sub && targetRole !== "ADMIN") throw new ApiError(409, "You cannot demote your own account");

  if (body.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: body.branchId, businessId: session.businessId }, select: { id: true } });
    if (!branch) throw new ApiError(422, "Branch not found");
  }

  const { password, pin, accessRoleId: bodyAccessRoleId, role: bodyRole, ...rest } = body;
  const data: Prisma.UserUpdateInput = { ...rest };
  if (password) data.passwordHash = await bcrypt.hash(password, 12);
  if (pin) {
    data.pinCodeHash = await bcrypt.hash(pin, 10);
    data.pinVerifier = await makePinVerifier(pin);
  }
  if (bodyAccessRoleId !== undefined) {
    if (targetAccessRoleId) {
      data.accessRole = { connect: { id: targetAccessRoleId } };
    } else {
      data.accessRole = { disconnect: true };
    }
    data.role = targetRole;
  } else if (bodyRole !== undefined) {
    data.role = targetRole;
  }

  const user = await prisma.user.update({
    where: { id, businessId: session.businessId },
    data,
    select: safeUser,
  });
  return ok({ ...user, roleName: (user as any).accessRole?.name ?? user.role });
});
