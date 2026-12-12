import type { Session } from "./auth";

export type BranchScopeSession = Pick<Session, "branchId" | "businessId"> & {
  isHeadOffice?: boolean | null;
};

export function isHeadOffice(session: BranchScopeSession): boolean {
  return session.isHeadOffice === true;
}

export function canManageOrganization(session: BranchScopeSession): boolean {
  return isHeadOffice(session);
}

export function canAccessBranch(session: BranchScopeSession, branchId: string): boolean {
  return session.branchId === branchId || isHeadOffice(session);
}

export function requireBranchAccess(session: BranchScopeSession, branchId: string): string {
  if (!canAccessBranch(session, branchId)) throw new Error("You can only access your assigned branch");
  return branchId;
}

export function requireExplicitBranchWrite(
  session: BranchScopeSession,
  branchId: string | null | undefined,
  requestedBranchId?: string | null,
): string {
  const target = requestedBranchId ?? session.branchId;
  if (!target) throw new Error("Choose an explicit branch for this transaction");
  if (requestedBranchId && requestedBranchId !== session.branchId && !isHeadOffice(session)) {
    throw new Error("You can only write to your assigned branch");
  }
  if (branchId && branchId !== target && !isHeadOffice(session)) {
    throw new Error("Branch does not match this transaction");
  }
  return requireBranchAccess(session, target);
}

export function resolveReadBranchScope(
  session: BranchScopeSession,
  requestedBranchId?: string | null,
): { branchId?: string } {
  if (!isHeadOffice(session)) return { branchId: session.branchId };
  if (!requestedBranchId || requestedBranchId === "all") return {};
  return { branchId: requestedBranchId };
}

export function assertNoConsolidatedTransactionWrite(branchId: string | null | undefined): asserts branchId is string {
  if (!branchId || branchId === "all") throw new Error("An explicit branch is required for transactional writes");
}
