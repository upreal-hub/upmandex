import "server-only";
import { requireAdmin } from "@/lib/authorization";
import { createActivityLogData } from "@/lib/activity";
import { prisma } from "@/lib/prisma";
import { ensurePersonForTwitchSession, retryTwitchIdentityTransaction } from "@/lib/twitch-identity";

export async function inspectProfileReliability(twitchUserId: string) {
  try {
    if (!(await requireAdmin()).ok) return { status: "forbidden" } as const;
    if (!/^[1-9]\d{0,29}$/.test(twitchUserId)) return { status: "invalid" } as const;
    const user = await prisma.user.findUnique({ where: { twitchUserId }, select: {
      id: true, discordUserId: true, discordLinkedPersonId: true, discordLinkedSince: true,
      person: { select: { id: true } },
    } });
    if (!user) return { status: "unknown" } as const;
    const discord = !user.discordUserId ? "unlinked"
      : user.discordLinkedSince && user.discordLinkedPersonId === user.person?.id ? "verified" : "review";
    return { status: user.person ? "linked" : discord === "review" ? "review" : "missing", userId: user.id,
      personId: user.person?.id ?? null, discord } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}

/** Explicit, audited repair. This operation never picks or moves an existing profile. */
export async function repairVerifiedProfile(twitchUserId: string, expectedUserId: string) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) return { status: "forbidden" } as const;
    if (!/^[1-9]\d{0,29}$/.test(twitchUserId) || !expectedUserId) return { status: "invalid" } as const;
    return await retryTwitchIdentityTransaction(() => prisma.$transaction(async tx => {
      const [user] = await tx.$queryRaw<{ id: string; discordUserId: string | null; discordLinkedPersonId: string | null }[]>`
        SELECT id, "discordUserId", "discordLinkedPersonId" FROM "User"
        WHERE id=${expectedUserId} AND "twitchUserId"=${twitchUserId} FOR UPDATE
      `;
      if (!user) return { status: "review" } as const;
      const person = await tx.person.findUnique({ where: { userId: user.id }, select: { id: true } });
      if (person) return { status: "linked" } as const;
      if (user.discordUserId || user.discordLinkedPersonId) return { status: "review" } as const;
      const repaired = await ensurePersonForTwitchSession(tx, twitchUserId);
      if (!repaired) return { status: "review" } as const;
      await tx.activityLog.create({ data: createActivityLogData({
        action: "PERSON_CREATED", context: { origin: "ADMIN", actor: admin.user },
        person: { id: repaired.person.id, displayName: repaired.displayName },
        metadata: { changes: ["Created missing Person using verified Twitch identity"] },
      }) });
      return { status: "repaired" } as const;
    }));
  } catch {
    return { status: "unavailable" } as const;
  }
}
