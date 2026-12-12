import { Prisma } from "@prisma/client";
import type { BranchScopeSession } from "./branch-scope";
import { prisma } from "./db";

export async function recordAuditEvent(input: {
  session: BranchScopeSession & { sub?: string; businessId: string };
  branchId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string | null;
  details?: Record<string, unknown>;
  client?: Prisma.TransactionClient;
}) {
  const db = input.client ?? prisma;
  await db.auditEvent.create({
    data: {
      businessId: input.session.businessId,
      branchId: input.branchId ?? null,
      userId: input.session.sub ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason ?? null,
      details: (input.details ?? {}) as Prisma.InputJsonValue,
    },
  });
}
