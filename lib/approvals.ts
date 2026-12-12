import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { ApiError } from "./http";
import type { Session } from "./auth";

export async function verifyManagerApproval(session: Session, password: string | undefined, _reason = "approval"): Promise<string> {
  if (!password || password.trim().length === 0) throw new ApiError(403, "Manager or admin password is required");
  const approvers = await prisma.user.findMany({
    where: {
      businessId: session.businessId,
      branchId: session.branchId,
      isActive: true,
      role: { in: ["ADMIN", "MANAGER"] },
    },
    select: { id: true, passwordHash: true, name: true },
  });
  // A custom role cannot approve unless it is linked to a real admin/manager login on this branch.
  for (const approver of approvers) {
    if (await bcrypt.compare(password, approver.passwordHash)) return approver.id;
  }
  throw new ApiError(403, "Manager or admin approval failed");
}
