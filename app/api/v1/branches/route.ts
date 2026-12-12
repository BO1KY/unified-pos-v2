import type { Prisma } from "@prisma/client";
import { isHeadOffice } from "../../../../lib/branch-scope";
import { recordAuditEvent } from "../../../../lib/audit";
import { prisma } from "../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../lib/http";
import { branchCreateSchema } from "../../../../lib/schemas";
import { can } from "../../../../lib/rbac";

const branchFields = {
  id: true,
  code: true,
  name: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  managerName: true,
  isActive: true,
  isHeadOffice: true,
  settings: true,
  modules: true,
  templateId: true,
  createdAt: true,
} as const;

export const GET = route(async () => {
  const session = await requireSession();
  const headOffice = isHeadOffice(session);
  return ok(
    await prisma.branch.findMany({
      where: headOffice ? { businessId: session.businessId } : { businessId: session.businessId, id: session.branchId },
      orderBy: { createdAt: "asc" },
      select: branchFields,
    }),
  );
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageBranches(session)) throw new ApiError(403, "Forbidden");
  const body = branchCreateSchema.parse(await readJson(req));

  const branch = await prisma.$transaction(async (tx) => {
    let inheritedSettings: Prisma.InputJsonValue = {};
    let inheritedModules: Prisma.InputJsonValue = {};
    if (body.templateId) {
      const template = await tx.branchTemplate.findFirst({
        where: { id: body.templateId, businessId: session.businessId },
        select: { settings: true, modules: true },
      });
      if (!template) throw new ApiError(422, "Branch template not found");
      inheritedSettings = template.settings as Prisma.InputJsonValue;
      inheritedModules = template.modules as Prisma.InputJsonValue;
    }

    const created = await tx.branch.create({
      data: {
        businessId: session.businessId,
        code: body.code,
        name: body.name,
        address: body.address ?? null,
        phone: body.phone ?? null,
        email: body.email ?? null,
        contactName: body.contactName ?? null,
        managerName: body.managerName ?? null,
        templateId: body.templateId ?? null,
        settings: (body.settings as Prisma.InputJsonValue | undefined) ?? inheritedSettings,
        modules: (body.modules as Prisma.InputJsonValue | undefined) ?? inheritedModules,
      },
      select: branchFields,
    });

    if (body.managerUserId) {
      const manager = await tx.user.findFirst({
        where: { id: body.managerUserId, businessId: session.businessId, isActive: true },
        select: { id: true, name: true },
      });
      if (!manager) throw new ApiError(422, "Branch manager or administrator not found");
      await tx.user.update({ where: { id: manager.id }, data: { branchId: created.id } });
      if (!body.managerName) await tx.branch.update({ where: { id: created.id }, data: { managerName: manager.name } });
    }

    await recordAuditEvent({
      session: { ...session, businessId: session.businessId, sub: session.sub },
      branchId: created.id,
      action: "BRANCH_CREATED",
      entityType: "Branch",
      entityId: created.id,
      details: { code: created.code, name: created.name, templateId: body.templateId ?? null },
      client: tx,
    });

    return tx.branch.findUniqueOrThrow({ where: { id: created.id }, select: branchFields });
  });
  return ok(branch, 201);
});
