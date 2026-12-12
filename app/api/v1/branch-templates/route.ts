import type { Prisma } from "@prisma/client";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { can } from "../../../../lib/rbac";
import { branchTemplateCreateSchema } from "../../../../lib/schemas";

export const GET = route(async () => {
  const session = await requireSession();
  if (!can.manageBranches(session)) throw new ApiError(403, "Forbidden");
  return ok(await prisma.branchTemplate.findMany({ where: { businessId: session.businessId }, orderBy: { name: "asc" } }));
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageBranches(session)) throw new ApiError(403, "Forbidden");
  const body = branchTemplateCreateSchema.parse(await readJson(req));
  const template = await prisma.branchTemplate.create({
    data: {
      businessId: session.businessId,
      name: body.name,
      description: body.description ?? null,
      settings: (body.settings ?? {}) as Prisma.InputJsonValue,
      modules: (body.modules ?? {}) as Prisma.InputJsonValue,
    },
  });
  return ok(template, 201);
});
