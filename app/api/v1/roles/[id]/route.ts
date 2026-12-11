import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { isPermission } from "../../../../../lib/permissions";
import { can } from "../../../../../lib/rbac";

type Ctx = { params: Promise<{ id: string }> };

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  baseRole: z.nativeEnum(Role).optional(),
  permissions: z.array(z.string().refine(isPermission, "Unknown permission")).optional(),
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");

  const { id } = await params;
  const body = updateSchema.parse(await readJson(req));

  const existing = await prisma.roleDefinition.findUnique({
    where: { id },
    select: { id: true, businessId: true, name: true },
  });
  if (!existing || existing.businessId !== session.businessId) {
    throw new ApiError(404, "Role not found");
  }

  if (body.name && body.name !== existing.name) {
    const duplicate = await prisma.roleDefinition.findFirst({
      where: { businessId: session.businessId, name: body.name },
      select: { id: true },
    });
    if (duplicate) throw new ApiError(409, "A role with this name already exists");
  }

  const role = await prisma.roleDefinition.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description } : {}),
      ...(body.baseRole !== undefined ? { baseRole: body.baseRole } : {}),
      ...(body.permissions !== undefined ? { permissions: body.permissions } : {}),
    },
    select: { id: true, name: true, baseRole: true, permissions: true },
  });
  return ok(role);
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");

  const { id } = await params;
  const role = await prisma.roleDefinition.findUnique({
    where: { id },
    select: { id: true, businessId: true, _count: { select: { users: true } } },
  });
  if (!role || role.businessId !== session.businessId) throw new ApiError(404, "Role not found");
  if (role._count.users > 0) {
    throw new ApiError(409, "Cannot delete a role that is assigned to users");
  }
  await prisma.roleDefinition.delete({ where: { id } });
  return ok({ id });
});
