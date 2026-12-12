import { prisma } from "../../../../../lib/db";
import { ApiError, ok, requireSession, route } from "../../../../../lib/http";
import { effectivePermissions } from "../../../../../lib/permissions";

export const GET = route(async () => {
  const session = await requireSession();
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    include: {
      branch: { select: { id: true, name: true, code: true, isHeadOffice: true, isActive: true } },
      accessRole: { select: { id: true, name: true, permissions: true } },
    },
  });
  // A session whose user was deleted is no longer signed in: answer 401 so the client
  // treats it like any other expired session, not as a missing record (404).
  if (!user) throw new ApiError(401, "Not authenticated");
  return ok({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleName: user.accessRole?.name ?? user.role,
    permissions: effectivePermissions(user.role, user.accessRole?.permissions),
    salesCode: user.salesCode,
    branch: user.branch,
    isHeadOffice: user.branch?.isHeadOffice ?? false,
  });
});
