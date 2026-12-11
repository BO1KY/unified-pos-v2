import { Prisma } from "@prisma/client";
import { prisma } from "./db";

const PREFIX = "SC-";

export async function nextSalesCode(
  businessId: string,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  const client = tx ?? prisma;
  const latest = await client.user.findFirst({
    where: { businessId, salesCode: { not: null } },
    orderBy: { salesCode: "desc" },
    select: { salesCode: true },
  });
  const match = latest?.salesCode?.match(new RegExp(`^${PREFIX}(\\d+)$`));
  const next = match ? parseInt(match[1], 10) + 1 : 1;
  return `${PREFIX}${String(next).padStart(4, "0")}`;
}
