import "server-only";

import { getAchievementCosmetic } from "@/lib/achievements";
import { parisDate } from "@/lib/garticdle";
import { dailyStreak } from "@/lib/garticdle-statistics";
import { questJournal } from "@/lib/quest-journal";
import { prisma } from "@/lib/prisma";
import { UP_MAN_RARITIES } from "@/lib/upman-rarity";
import { publicUpmanWhere } from "@/lib/upman-visibility";
import { isVersionedArtworkPath } from "@/lib/stream-media-path";

export const cloudViews = ["profile", "collection", "stats", "achievements", "garticdle", "creations"] as const;
export type CloudView = (typeof cloudViews)[number];
const visibleUpman = { ...publicUpmanWhere, rarity: { not: "Secret" } };

type Viewer = { id: string; twitchUserId: string; person: { id: string; equippedTitleAchievementKey: string | null } };

async function collection(userId: string, classic: boolean) {
  const [row]=await prisma.$queryRaw<{counts:{rarity:string;total:number;owned:number}[];latest:{name:string;slug:string;rarity:string}|null}[]>`
    WITH eligible AS (
      SELECT id,name,slug,rarity FROM "Upman" WHERE "dexVisibility"='PUBLIC' AND rarity<>'Secret'
        AND (NOT ${classic} OR ("isPullable" AND rarity IN ('Common','Rare','Epic','Mythic','Legendary')))
    ), counts AS (
      SELECT e.rarity,count(*)::int total,count(i.id)::int owned FROM eligible e
      LEFT JOIN "Inventory" i ON i."upmanId"=e.id AND i."userId"=${userId} GROUP BY e.rarity
    ), latest AS (
      SELECT e.name,e.slug,e.rarity FROM eligible e JOIN "Inventory" i ON i."upmanId"=e.id
      WHERE i."userId"=${userId} ORDER BY i."obtainedAt" DESC,i.id DESC LIMIT 1
    )
    SELECT coalesce((SELECT jsonb_agg(c) FROM counts c),'[]'::jsonb) counts,
      (SELECT to_jsonb(l) FROM latest l) latest`;
  if(!row)throw new Error("Collection unavailable");
  const total=row.counts.reduce((sum,x)=>sum+x.total,0),owned=row.counts.reduce((sum,x)=>sum+x.owned,0);
  return { owned, total, percent: total ? Math.round(owned / total * 100) : null,
    rarities: UP_MAN_RARITIES.filter(rarity => rarity !== "Secret" && (!classic || rarity !== "Event")).map(rarity => ({
      rarity, total: row.counts.find(x=>x.rarity===rarity)?.total??0, owned:row.counts.find(x=>x.rarity===rarity)?.owned??0,
    })),
    latest: row.latest,
  };
}

export function dailySummary(rows: { date: string; mode: string; wonAt: Date | null; attempts: number }[], today: string) {
  return Object.fromEntries(["classic", "pixel"].map(mode => {
    const games = rows.filter(game => game.mode === mode);
    const wins = games.filter(game => game.wonAt);
    const dates = new Set(wins.map(game => game.date));
    let best = 0, consecutive = 0, last = 0;
    for (const date of [...dates].sort()) {
      const current = Date.parse(date);
      consecutive = current - last === 86_400_000 ? consecutive + 1 : 1;
      last = current;
      best = Math.max(best, consecutive);
    }
    return [mode, { played: games.length, wins: wins.length,
      rate: games.length ? Math.round(wins.length / games.length * 100) : null,
      streak: dailyStreak(dates, today), best,
      average: wins.length ? wins.reduce((sum, game) => sum + game.attempts, 0) / wins.length : null }];
  }));
}

export async function cloudUpmanStatistics(view: CloudView, user: Viewer) {
  const personId = user.person.id;
  switch (view) {
    case "profile": {
      const key = user.person.equippedTitleAchievementKey;
      const [progress, represented, creations, title] = await Promise.all([
        collection(user.id, true),
        prisma.upman.findFirst({ where: { ...visibleUpman, representedPersonId: personId },
          orderBy: [{ name: "asc" }, { slug: "asc" }], select: { name: true, slug: true, rarity: true, image: true } }),
        prisma.upman.count({ where: { ...visibleUpman, creatorPersonId: personId } }),
        key ? prisma.personAchievement.findUnique({ where: { personId_achievementKey: { personId, achievementKey: key } }, select: { id: true } }) : null,
      ]);
      const picture = represented?.image;
      const image = picture && (/^\/(?:upmans\/[\w.-]+\.(?:png|webp|gif)|api\/submission-media\/[\w-]+)$/.test(picture) || isVersionedArtworkPath(picture))
        ? picture : null;
      return { title: title && key ? getAchievementCosmetic(key, "title")?.label ?? null : null,
        represented: represented ? { name: represented.name, slug: represented.slug, rarity: represented.rarity, image } : null, creations,
        collection: { owned: progress.owned, total: progress.total, percent: progress.percent } };
    }
    case "collection":
      return collection(user.id, false);
    case "stats": {
      const pulls = await prisma.pullEvent.groupBy({ by: ["upmanId", "upmanRarity", "result"],
        where: { userId: user.id, upman: visibleUpman }, _count: { _all: true } });
      return {
        total: pulls.reduce((sum, row) => sum + row._count._all, 0),
        discoveries: new Set(pulls.filter(row => row.result === "NEW").map(row => row.upmanId)).size,
        duplicates: pulls.filter(row => row.result === "DUPLICATE").reduce((sum, row) => sum + row._count._all, 0),
        rarities: UP_MAN_RARITIES.filter(rarity => rarity !== "Secret").map(rarity => ({
          rarity, count: pulls.filter(row => row.upmanRarity === rarity).reduce((sum, row) => sum + row._count._all, 0),
        })),
      };
    }
    case "achievements": {
      const journal = await questJournal(personId);
      if (!journal) return null;
      const community = journal.families.filter(family => family.category === "Community");
      return { summary: { total: journal.summary.total, reached: journal.summary.reached, claimable: journal.summary.claimable },
        community: community.map(family => ({ name: family.name, current: family.current,
          target: family.levels.find(level => level.state === "Locked")?.target ?? null,
          reached: family.levels.filter(level => level.state !== "Locked").length })) };
    }
    case "garticdle": {
      const today = parisDate(Date.now());
      const rows = await prisma.garticdleRun.findMany({ where: { player: user.twitchUserId, date: { lte: today },
        OR: [{ startedAt: { not: null } }, { attempts: { gt: 0 } }, { wonAt: { not: null } }] },
        select: { date: true, mode: true, wonAt: true, attempts: true } });
      return dailySummary(rows, today);
    }
    case "creations": {
      const upmans = { ...visibleUpman, creatorPersonId: personId };
      const ocs = { submittedBy: user.twitchUserId, active: true, deleted: false };
      const [published, approved, preview, ocPreview] = await Promise.all([
        prisma.upman.count({ where: upmans }),
        prisma.garticdleOC.count({ where: ocs }),
        prisma.upman.findMany({ where: upmans, take: 4, orderBy: [{ name: "asc" }, { slug: "asc" }], select: { name: true, slug: true, rarity: true } }),
        prisma.garticdleOC.findMany({ where: ocs, take: 4, orderBy: [{ submittedAt: "desc" }, { id: "asc" }], select: { name: true } }),
      ]);
      return { published, approved, preview, ocPreview };
    }
  }
}
