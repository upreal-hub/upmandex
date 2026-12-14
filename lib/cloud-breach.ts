import "server-only";
import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { capsuleKey, changeCapsules } from "@/lib/pull-capsules";
import { persistWeightedPull } from "@/lib/pulls";
import { safelySyncLinkedPersonAchievementsByLogin } from "@/lib/achievements";
import { readAdminRecord } from "@/lib/admin-v07-store";
import { parseAdminRecord } from "@/lib/admin-v07-config";
import { getActiveTwitchStream } from "@/lib/twitch-live-stream";

class PullUnavailable extends Error {}

export async function breachStatus() {
  try {
    const record = await readAdminRecord("breach");
    if (record && parseAdminRecord("breach",record.data)?.paused) return "closed";
  } catch { return "unavailable"; }
  const test = process.env.CLOUD_BREACH_LOCAL_TEST;
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL &&
      process.env.AUTH_URL === "http://localhost:3000" &&
      process.env.DATABASE_URL === "postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable" &&
      (test === "open" || test === "closed" || test === "unavailable")) return test;
  const stream = await getActiveTwitchStream();
  return stream.status === "active" ? "open" : stream.status === "offline" ? "closed" : "unavailable";
}

// The navigation badge is advisory; opening capsules still checks the live status.
let badgeStatus: { expiresAt: number; value: ReturnType<typeof breachStatus> } | undefined;
export function breachBadgeStatus() {
  if (!badgeStatus || badgeStatus.expiresAt <= Date.now()) {
    badgeStatus = { expiresAt: Date.now() + 30_000, value: breachStatus() };
  }
  return badgeStatus.value;
}

export async function openPullCapsules(twitchUserId: string, operationId: string, count: 1 | 10,
  checkStatus = breachStatus) {
  const viewer = await prisma.user.findUnique({ where: { twitchUserId },
    select: { id: true, twitchLogin: true, displayName: true, person: { select: { id: true } } } });
  if (!viewer?.person) return { status: "unlinked" };
  const personId = viewer.person.id;
  const key = capsuleKey("breach", personId, operationId);
  const eventIds = Array.from({ length: count }, (_, index) => "breach:" + capsuleKey(key, String(index)));
  const existing = await prisma.pullCapsuleTransaction.findUnique({ where: { key }, select: { key: true } });
  if (!existing) {
    const status = await checkStatus();
    if (status !== "open") return { status };
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await prisma.$transaction(async tx => {
        const [owner] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Person" WHERE id = ${personId} AND "userId" = ${viewer.id} FOR UPDATE
        `;
        if (!owner) return { status: "unlinked" };
        const debit = await changeCapsules(tx, { key, personId, amount: -count, source: "breach",
          eventId: operationId, reason: "Cloud Breach opening" });
        if (debit !== "recorded" && debit !== "duplicate") return { status: debit };
        if (debit === "recorded") {
          for (const requestId of eventIds) {
            const result = await persistWeightedPull(tx, { requestId, viewer: {
              twitchUserId, twitchLogin: viewer.twitchLogin, displayName: viewer.displayName,
            } }, viewer, "SYSTEM");
            if (result.status !== "resolved") throw new PullUnavailable();
          }
        }
        const events = await tx.pullEvent.findMany({
          where: { requestId: { in: eventIds }, userId: viewer.id },
          select: { requestId: true, result: true, upman: { select: {
            dexVisibility: true, rarity: true, slug: true, name: true, image: true, creator: true,
          } } },
        });
        if (events.length !== count) throw new PullUnavailable();
        const results = new Map(events.map(event => [event.requestId, event]));
        const available = await tx.pullCapsuleBalance.findUniqueOrThrow({ where: { personId }, select: { available: true } });
        return { status: "resolved", available: available.available, replayed: debit === "duplicate",
          pulls: eventIds.map(id => {
            const { result, upman } = results.get(id)!;
            if (!upman || upman.dexVisibility !== "PUBLIC" || upman.rarity === "Secret" || upman.rarity === "Event") return { result, upman: null };
            const { slug, name, rarity, image, creator } = upman;
            return { result, upman: { slug, name, rarity, image, creator } };
          }) };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15_000 });
      if (result.status === "resolved" && !result.replayed) await safelySyncLinkedPersonAchievementsByLogin(viewer.twitchLogin);
      return result;
    } catch (error) {
      if (error instanceof PullUnavailable) return { status: "unavailable" };
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P2034", "P2002"].includes(error.code)) throw error;
    }
  }
  return { status: "unavailable" };
}
