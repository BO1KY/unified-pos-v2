import bcrypt from "bcryptjs";
import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { assertLinkable, employeeCreateSchema } from "../../../../../lib/hr";
import { noonUtc } from "../../../../../lib/accounting";
import { can } from "../../../../../lib/rbac";
import { isHeadOffice } from "../../../../../lib/branch-scope";
import { isPermission } from "../../../../../lib/permissions";
import { makePinVerifier } from "../../../../../lib/pin";
import { nextSalesCode } from "../../../../../lib/sales-code";

// Employee records, by name. Head Office sees everyone; branch-scoped staff
// see employees assigned to their own branch (by employee branch or linked login).
export const GET = route(async () => {
  const session = await requireSession();
  const employees = await prisma.employee.findMany({
    where: { businessId: session.businessId },
    orderBy: { name: "asc" },
    include: { user: { select: { id: true, name: true, branchId: true } } },
  });
  if (!isHeadOffice(session)) {
    if (!can.manageStaffRecords(session)) throw new ApiError(403, "Forbidden");
    return ok(
      employees
        .filter((e) => e.branchId === session.branchId || e.user?.branchId === session.branchId)
        .map(({ salary: _salary, ...e }) => e),
    );
  }
  return ok(employees);
});

export const POST = route(async (req) => {
  const session = await requireSession();
  if (!can.manageStaffRecords(session)) throw new ApiError(403, "Forbidden");
  const body = employeeCreateSchema.parse(await readJson(req));
  await assertLinkable(session.businessId, body.userId ?? null, null);
  const headOffice = isHeadOffice(session);

  // Shared employee record + login. Existing linked logins remain supported for migration,
  // but a brand-new employee always gets a password, a role and an assigned permission role.
  const linkedUser = body.userId ? await prisma.user.findUnique({ where: { id: body.userId }, select: { branchId: true } }) : null;
  if (!headOffice && body.userId && linkedUser?.branchId !== session.branchId) throw new ApiError(403, "You can only link users from your assigned branch");
  if (!headOffice && body.branchId && body.branchId !== session.branchId) throw new ApiError(403, "You can only assign employees to your assigned branch");
  const employeeBranchId = !headOffice
    ? session.branchId
    : body.branchId === undefined
      ? (linkedUser?.branchId ?? session.branchId)
      : body.branchId;
  const userBranchId = employeeBranchId ?? session.branchId;
  if (employeeBranchId) {
    const branch = await prisma.branch.findFirst({ where: { id: employeeBranchId, businessId: session.businessId }, select: { id: true } });
    if (!branch) throw new ApiError(422, "Branch not found");
  }

  const employeeData = {
    businessId: session.businessId,
    name: body.name,
    email: body.email || null,
    phone: body.phone || null,
    jobTitle: body.jobTitle || null,
    department: body.department || null,
    startDate: body.startDate ? noonUtc(body.startDate) : null,
    branchId: employeeBranchId,
    salary: body.salary ?? 0,
    isActive: body.isActive ?? true,
  };

  if (body.userId) {
    const employee = await prisma.employee.create({
      data: { ...employeeData, userId: body.userId },
      include: { user: { select: { id: true, name: true, email: true, role: true, salesCode: true } } },
    });
    return ok(employee, 201);
  }

  // New employee + login. Required for cashiers, managers, admins, drivers, accountants, etc.
  const userBranch = await prisma.branch.findFirst({ where: { id: userBranchId, businessId: session.businessId }, select: { id: true } });
  if (!userBranch) throw new ApiError(422, "Branch not found");
  if (!body.password || body.password.length < 8) throw new ApiError(422, "A password (8+ characters) is required");
  if (!body.role && !body.accessRoleId) throw new ApiError(422, "Choose a role");
  const email = (body.email ?? "").trim().toLowerCase();
  if (!email) throw new ApiError(422, "A login email is required");
  if (!email.includes("@")) throw new ApiError(422, "A valid login email is required");

  const employee = await prisma.$transaction(async (tx) => {
    let accessRoleId = body.accessRoleId ?? null;
    let baseRole = body.role ?? "CASHIER";
    if (!headOffice && baseRole === "ADMIN") throw new ApiError(403, "Only Head Office can assign administrator access");
    if (accessRoleId) {
      const accessRole = await tx.roleDefinition.findFirst({
        where: { id: accessRoleId, businessId: session.businessId },
        select: { id: true, baseRole: true },
      });
      if (!accessRole) throw new ApiError(422, "Role not found");
      baseRole = accessRole.baseRole;
      if (!headOffice && baseRole === "ADMIN") throw new ApiError(403, "Only Head Office can assign administrator access");
    } else if ((body.permissions ?? []).some(isPermission)) {
      // Admins can assign explicit permissions immediately; a named custom role is created for this employee.
      const permissions = (body.permissions ?? []).filter(isPermission);
      let roleName = `${body.name} permissions`;
      if (await tx.roleDefinition.findFirst({ where: { businessId: session.businessId, name: roleName }, select: { id: true } })) {
        roleName = `${roleName} ${Date.now().toString(36)}`;
      }
      const createdRole = await tx.roleDefinition.create({
        data: { businessId: session.businessId, name: roleName, baseRole, permissions },
      });
      accessRoleId = createdRole.id;
    }

    const password = body.password ?? "";
    const pin =
      body.pin ??
      (baseRole === "CASHIER" && /^\d{4,6}$/.test(password) ? password : undefined);
    const salesCode = await nextSalesCode(session.businessId, tx);
    const user = await tx.user.create({
      data: {
        businessId: session.businessId,
          branchId: userBranchId,
          name: body.name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        pinCodeHash: pin ? await bcrypt.hash(pin, 10) : null,
        pinVerifier: pin ? await makePinVerifier(pin) : null,
        role: baseRole,
        accessRoleId,
        salesCode,
      },
    });
    return tx.employee.create({
      data: { ...employeeData, userId: user.id, email: email },
      include: { user: { select: { id: true, name: true, email: true, role: true, salesCode: true } } },
    });
  });
  return ok(employee, 201);
});
