import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { getAchievementCosmetic, getAchievementDefinition } from "@/lib/achievements";
import { prisma } from "@/lib/prisma";
import { creditQuestCapsules } from "@/lib/pull-capsules";
import { effectiveQuestCatalog } from "@/lib/admin-v07-store";
import { readQuestMetrics } from "@/lib/quest-metrics";


async function evaluate(tx: Prisma.TransactionClient, personId: string, write = true) {
  if (write) {
    const [lock] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Person" WHERE id=${personId} FOR UPDATE`;
    if (!lock) return null;
  }
  const owner = await tx.person.findUnique({ where: { id: personId }, select: {
    id: true, userId: true, firstDiscordLinkedAt: true, user: { select: { twitchUserId: true } },
    achievements: { select: { achievementKey: true, unlockedAt: true } },
    questLevels: { select: { levelKey: true, reachedAt: true, claimedAt: true, capsules: true } },
  } });
  if (!owner) return null;
  const values = await readQuestMetrics(tx, owner);
  const historical = new Map(owner.achievements.map(entry => [entry.achievementKey, entry.unlockedAt]));
  const saved = new Map(owner.questLevels.map(entry => [entry.levelKey, entry]));
  const now = new Date();
  const reached: { personId: string; levelKey: string; reachedAt: Date }[] = [];
  const families = (await effectiveQuestCatalog(tx)).map(family => {
    const current = values[family.metric] ?? null;
    const levels = family.levels.filter(level=>!level.historicalOnly||saved.has(level.id)||(level.legacyKey!==null&&historical.has(level.legacyKey))).map(level => {
      const row = saved.get(level.id);
      const old = level.legacyKey ? historical.get(level.legacyKey) : undefined;
      const reachedAt = row?.reachedAt ?? old ?? (!level.historicalOnly && current !== null && current >= level.target ? now : null);
      if (reachedAt && !row) reached.push({ personId, levelKey: level.id, reachedAt });
      return { ...level, reachedAt, claimedAt: row?.claimedAt ?? null, awardedCapsules: row?.capsules ?? null,
        state: row?.claimedAt ? "Claimed" as const : reachedAt ? "Claimable" as const : "Locked" as const };
    });
    return { ...family, current, max: levels.filter(level=>!level.historicalOnly).every(level => level.state !== "Locked"), levels };
  });
  const legacy = owner.achievements.map(({ achievementKey: key, unlockedAt }) => ({
    key, unlockedAt, name: getAchievementDefinition(key)?.name ?? getAchievementCosmetic(key, "title")?.label ?? key,
    retired: !getAchievementDefinition(key),
    cosmetics: (["title", "background", "banner", "accent"] as const).map(slot => ({ slot, ...getAchievementCosmetic(key, slot) })).filter(item => item.styleKey),
  }));
  return { reached, families, legacy };
}

export async function questJournal(personId: string, operation?: { levelId: string } | { all: true }) {
  return prisma.$transaction(async tx => {
    const snapshot = await evaluate(tx, personId);
    if (!snapshot) return null;
    if (snapshot.reached.length) await tx.questLevelRecord.createMany({ data: snapshot.reached, skipDuplicates: true });
    const levels = snapshot.families.flatMap(family => family.levels);
    const claims = operation ? levels.filter(level => level.state === "Claimable" && ("all" in operation || operation.levelId === level.id)) : [];
    if (claims.length) {
      const claimedAt = new Date();
      await creditQuestCapsules(tx, personId, claims.map(level => ({ levelKey: level.id, capsules: level.reward.capsules })));
      for (const capsules of [1, 3, 5, 10]) {
        const batch = claims.filter(level => level.reward.capsules === capsules);
        if (!batch.length) continue;
        await tx.questLevelRecord.updateMany({ where: { personId, levelKey: { in: batch.map(level => level.id) }, claimedAt: null },
          data: { claimedAt, capsules } });
        for (const level of batch) {
          level.claimedAt = claimedAt;
          level.awardedCapsules = capsules;
          level.state = "Claimed";
        }
      }
    }
    const claimable = levels.filter(level => level.state === "Claimable");
    const balance = await tx.pullCapsuleBalance.findUnique({ where: { personId }, select: { available: true } });
    return { families: snapshot.families, legacy: snapshot.legacy, events: snapshot.reached.map(row => ({
      type: "quest-level-reached", levelId: row.levelKey, at: row.reachedAt,
    })), summary: {
      total: levels.length, reached: levels.filter(level => level.state !== "Locked").length,
      claimable: claimable.length, pendingCapsules: claimable.reduce((total, level) => total + level.reward.capsules, 0),
      balance: balance?.available ?? 0,
    } };
  }, { timeout: 20_000 });
}

export async function simulateQuestCapsules(personId: string) {
  return prisma.$transaction(async tx => {
    const snapshot = await evaluate(tx, personId, false);
    const families=snapshot?.families??[];
    const levels = families.flatMap(family => family.levels).filter(level => level.state === "Claimable");
    const byCategory=Object.fromEntries([...new Set(families.map(family=>family.category))].map(category=>{
      const pending=families.filter(family=>family.category===category).flatMap(family=>family.levels).filter(level=>level.state==="Claimable");
      return [category,{levels:pending.length,capsules:pending.reduce((total,level)=>total+level.reward.capsules,0)}];
    }));
    return { levels: levels.length, capsules: levels.reduce((total, level) => total + level.reward.capsules, 0), byCategory };
  });
}
