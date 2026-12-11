import { z } from "zod";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { isPermission } from "../../../../lib/permissions";
import { can } from "../../../../lib/rbac";

const roleSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  baseRole: z.nativeEnum(Role),
  permissions: z.array(z.string().refine(isPermission, "Unknown permission")),
});

export const GET = route(async () => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");

  const roles = await prisma.roleDefinition.findMany({
    where: { businessId: session.businessId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      baseRole: true,
      permissions: true,
      createdAt: true,
      _count: { select: { users: true } },
    },
  });
  return ok(roles);
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageUsers(session)) throw new ApiError(403, "Forbidden");

  const body = roleSchema.parse(await readJson(req));
  const existing = await prisma.roleDefinition.findFirst({
    where: { businessId: session.businessId, name: body.name },
    select: { id: true },
  });
  if (existing) throw new ApiError(409, "A role with this name already exists");

  const role = await prisma.roleDefinition.create({
    data: {
      businessId: session.businessId,
      name: body.name,
      description: body.description ?? null,
      baseRole: body.baseRole,
      permissions: body.permissions,
    },
    select: { id: true, name: true, baseRole: true, permissions: true },
  });
  return ok(role, 201);
});
