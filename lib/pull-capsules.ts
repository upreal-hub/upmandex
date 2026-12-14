import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";

export const capsuleKey = (...parts: string[]) =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex");

export async function changeCapsules(tx: Prisma.TransactionClient, entry: {
  key: string;
  personId: string;
  amount: number;
  source: "first" | "daily" | "admin" | "breach" | "quest";
  eventId: string;
  reason: string;
  actorId?: string;
}) {
  if (!Number.isSafeInteger(entry.amount) || !entry.amount || Math.abs(entry.amount) > 1000) {
    throw new Error("Invalid capsule amount");
  }
  const [person] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Person" WHERE id = ${entry.personId} FOR UPDATE
  `;
  if (!person) return "unknown-person" as const;
  const previous = await tx.pullCapsuleTransaction.findUnique({ where: { key: entry.key } });
  if (previous) {
    return previous.personId === entry.personId && previous.amount === entry.amount &&
      previous.source === entry.source && previous.eventId === entry.eventId &&
      previous.reason === entry.reason && previous.actorId === (entry.actorId ?? null)
      ? "duplicate" as const : "conflict" as const;
  }
  await tx.pullCapsuleBalance.upsert({
    where: { personId: entry.personId },
    create: { personId: entry.personId, available: 0 },
    update: {},
  });
  const updated = await tx.pullCapsuleBalance.updateMany({
    where: { personId: entry.personId, available: { gte: Math.max(0, -entry.amount), lte: 2_147_483_647 - Math.max(0, entry.amount) } },
    data: { available: { increment: entry.amount } },
  });
  if (!updated.count) return "balance-limit" as const;
  await tx.pullCapsuleTransaction.create({ data: entry });
  return "recorded" as const;
}

/** Queue a journal claim under the same Person lock used by other capsule writers. */
export async function creditQuestCapsules(tx: Prisma.TransactionClient, personId: string,
  rewards: { levelKey: string; capsules: number }[]) {
  const total = rewards.reduce((sum, item) => sum + item.capsules, 0);
  if (!total || rewards.some(item => ![1, 3, 5, 10].includes(item.capsules))) throw new Error("Invalid quest credit");
  const [person] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Person" WHERE id=${personId} FOR UPDATE`;
  if (!person) throw new Error("Unknown quest profile");
  const balance = await tx.pullCapsuleBalance.findUnique({ where: { personId }, select: { available: true } });
  if ((balance?.available ?? 0) > 2_147_483_647 - total) throw new Error("Capsule balance limit");
  await tx.pullCapsuleBalance.upsert({ where: { personId }, create: { personId, available: total },
    update: { available: { increment: total } } });
  await tx.pullCapsuleTransaction.createMany({ data: rewards.map(item => ({
    key: capsuleKey("quest", personId, item.levelKey), personId, amount: item.capsules,
    source: "quest", eventId: item.levelKey, reason: "Quest Journal reward",
  })) });
}
