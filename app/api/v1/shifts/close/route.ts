import { prisma } from "../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../lib/http";
import { shiftCloseSchema } from "../../../../../lib/schemas";
import { lockOpenShift, shiftReport } from "../../../../../lib/shifts";
import { can } from "../../../../../lib/rbac";

// Blind count: the cashier enters actual cash; expected is computed server-side (see lib/shifts.ts).
// The response carries the full Z report for the shift as it stands once it is closed.
export const POST = route(async (req) => {
  const session = await requireSession();
  const input = shiftCloseSchema.parse(await readJson(req));
  const canViewVariance = can.viewVariance(session);
  const actualCash = input.actualCash;

  const closed = await prisma.$transaction(async (tx) => {
    const shift = await lockOpenShift(tx, session.branchId);
    if (!shift) throw new ApiError(409, "No open shift to close");
    const { expectedCash } = await shiftReport(tx, shift);
    return tx.posShift.update({
      where: { id: shift.id },
      data: {
        status: "CLOSED",
        closedById: session.sub,
        closedAt: new Date(),
        expectedCash,
        actualCash,
        variance: actualCash - expectedCash,
        closeDetails: {
          cashBreakdown: input.cashBreakdown ?? [],
          nonCashTotals: input.nonCashTotals ?? {},
        },
      },
    });
  });

  const report = await prisma.$transaction((tx) => shiftReport(tx, closed));
  return ok({
    ...closed,
    expectedCash: canViewVariance ? closed.expectedCash : null,
    variance: canViewVariance ? closed.variance : null,
    report: canViewVariance ? report : { ...report, expectedCash: null, variance: null },
  });
});
