import { prisma } from "../../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../../lib/http";
import { assertLinkable, employeeUpdateSchema } from "../../../../../../lib/hr";
import { noonUtc } from "../../../../../../lib/accounting";
import { can } from "../../../../../../lib/rbac";
import { isHeadOffice } from "../../../../../../lib/branch-scope";

type Ctx = { params: Promise<{ id: string }> };

// Update an employee. Send userId as null to unlink the login. Leave a field out to keep it.
export const PATCH = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.manageStaffRecords(session)) throw new ApiError(403, "Forbidden");
  const { id } = await params;
  const body = employeeUpdateSchema.parse(await readJson(req));
  const headOffice = isHeadOffice(session);
  const employee = await prisma.employee.findFirst({
    where: { id, businessId: session.businessId },
    include: { user: { select: { branchId: true } } },
  });
  if (!employee) throw new ApiError(404, "Employee not found");
  if (!headOffice) {
    const ownBranch = employee.branchId === session.branchId || employee.user?.branchId === session.branchId;
    if (!ownBranch) throw new ApiError(403, "Employee belongs to another branch");
    if (body.branchId !== undefined && body.branchId !== session.branchId) throw new ApiError(403, "You can only assign employees to your assigned branch");
  }
  if (body.branchId) {
    const branch = await prisma.branch.findFirst({ where: { id: body.branchId, businessId: session.businessId }, select: { id: true } });
    if (!branch) throw new ApiError(422, "Branch not found");
  }
  if (body.userId !== undefined) await assertLinkable(session.businessId, body.userId, employee.id);
  const data = {
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.email !== undefined ? { email: body.email || null } : {}),
    ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
    ...(body.jobTitle !== undefined ? { jobTitle: body.jobTitle || null } : {}),
    ...(body.department !== undefined ? { department: body.department || null } : {}),
    ...(body.startDate !== undefined ? { startDate: body.startDate ? noonUtc(body.startDate) : null } : {}),
    ...(body.userId !== undefined ? { userId: body.userId } : {}),
    ...(body.branchId !== undefined ? { branchId: body.branchId } : {}),
    ...(body.salary !== undefined ? { salary: body.salary } : {}),
    ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
  };
  return ok(await prisma.employee.update({ where: { id: employee.id }, data }));
});
