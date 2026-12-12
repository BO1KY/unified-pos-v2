import { can } from "../../../../../../lib/rbac";
import { prisma } from "../../../../../../lib/db";
import { ApiError, ok, readJson, requireSession, route } from "../../../../../../lib/http";
import { lockTransfer, requireStockManager, transferInclude } from "../../../../../../lib/purchasing";
import { moveStock } from "../../../../../../lib/stock";
import { transferReceiveSchema } from "../../../../../../lib/schemas";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  const session = await requireSession();
  if (!can.adjustStock(session)) throw new ApiError(403, "Forbidden");
  requireStockManager(session);
  const { id } = await params;
  const body = transferReceiveSchema.parse(await readJson(req).catch(() => ({})));

  const transfer = await prisma.$transaction(async (tx) => {
    const locked = await lockTransfer(tx, id, session.branchId, "to");
    if (!locked) throw new ApiError(404, "Transfer not found for this branch");
    if (locked.status !== "SENT" && locked.status !== "PARTIAL") throw new ApiError(409, "Only a sent or partly received transfer can be received");

    const current = await tx.stockTransfer.findUniqueOrThrow({ where: { id }, include: transferInclude });
    const requested = new Map<string, { quantity: number; discrepancyReason?: string | null }>();
    if (body?.lines && body.lines.length > 0) {
      for (const line of body.lines) requested.set(line.lineId, { quantity: line.quantity, discrepancyReason: line.discrepancyReason ?? null });
    } else {
      for (const line of current.lines) requested.set(line.id, { quantity: line.quantity - (line.quantityReceived ?? 0) });
    }

    const seen = new Set<string>();
    for (const [lineId, incoming] of requested) {
      if (seen.has(lineId)) throw new ApiError(422, "Each line can only appear once");
      seen.add(lineId);
      const line = current.lines.find((l) => l.id === lineId);
      if (!line) throw new ApiError(422, "A line does not belong to this transfer");
      const alreadyReceived = line.quantityReceived ?? 0;
      const outstanding = line.quantity - alreadyReceived;
      if (incoming.quantity <= 0) throw new ApiError(422, "Received quantity must be positive");
      if (incoming.quantity > outstanding) throw new ApiError(422, "More is being received than is still in transit", { lineId, outstanding });
    }

    for (const [lineId, incoming] of requested) {
      const line = current.lines.find((l) => l.id === lineId)!;
      const quantityReceived = (line.quantityReceived ?? 0) + incoming.quantity;
      await moveStock(tx, {
        productId: line.productId,
        branchId: session.branchId,
        userId: session.sub,
        change: incoming.quantity,
        type: "TRANSFER",
        referenceId: id,
        notes: `Received from ${current.fromBranch.code} on ${current.number}`,
      });
      await tx.stockTransferLine.update({
        where: { id: lineId },
        data: {
          quantityReceived,
          discrepancyReason: incoming.discrepancyReason ?? null,
        },
      });
    }

    const after = await tx.stockTransferLine.findMany({ where: { transferId: id } });
    const complete = after.every((l) => (l.quantityReceived ?? 0) >= l.quantity);
    await tx.stockTransfer.update({
      where: { id },
      data: complete
        ? { status: "RECEIVED", receivedById: session.sub, receivedAt: new Date() }
        : { status: "PARTIAL" },
    });
    return tx.stockTransfer.findUniqueOrThrow({ where: { id }, include: transferInclude });
  });
  return ok(transfer);
});
