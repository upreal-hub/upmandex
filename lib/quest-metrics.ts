import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { configuredCapsuleRules } from "@/lib/pull-capsule-rules";
import { parisDate } from "@/lib/garticdle";

type Owner = { id: string; userId: string | null; firstDiscordLinkedAt: Date | null; user: { twitchUserId: string | null } | null };

export async function readQuestMetrics(tx: Prisma.TransactionClient, person: Owner) {
  const { id, userId } = person;
  const twitchId = person.user?.twitchUserId;
  const rules = await configuredCapsuleRules(tx);
  type Row = {
    roster:{rarity:string;count:number}[]; inventory:{rarity:string;count:number}[];
    pulls:{rarity:string;total:number;discovered:number;duplicates:number}[];
    stream:{kind:string;count:number}[]; events:number; eventUpmans:number;
    creations:number; submissions:number; art:number; ocs:number;
    messages:number; days:number; hours:number; announcements:number; parties:number; daily:number; breach:number;
    dailies:{mode:string;wins:number;best:number}[];
  };
  const [row]=await tx.$queryRaw<Row[]>`
    WITH eligible AS (
      SELECT id,rarity FROM "Upman" WHERE "dexVisibility"='PUBLIC' AND "isPullable"
        AND rarity IN ('Common','Rare','Epic','Mythic','Legendary')
    ), roster AS (
      SELECT rarity,count(*)::int AS count FROM eligible GROUP BY rarity
    ), inventory AS (
      SELECT e.rarity,count(*)::int AS count FROM "Inventory" i JOIN eligible e ON e.id=i."upmanId"
      WHERE i."userId"=${userId} GROUP BY e.rarity
    ), pulls AS (
      SELECT "upmanRarity" AS rarity,count(*)::int AS total,
        count(DISTINCT "upmanId") FILTER (WHERE result='NEW')::int AS discovered,
        count(*) FILTER (WHERE result='DUPLICATE')::int AS duplicates
      FROM "PullEvent" WHERE "userId"=${userId} GROUP BY "upmanRarity"
    ), stream AS (
      SELECT kind,count(*)::int AS count FROM "TwitchAchievementEvent" WHERE "userId"=${userId}
        AND kind IN ('CHECK_IN','FIRST') GROUP BY kind
    ), event_grants AS (
      SELECT count(DISTINCT r."eventId")::int AS events,count(DISTINCT g."upmanId")::int AS upmans
      FROM "UpmanAcquisitionGrant" g JOIN "UpmanAcquisitionRule" r ON r.id=g."ruleId"
      WHERE g."userId"=${userId} AND r.method='EVENT_REDEEM'
    ), activity AS (
      SELECT kind,sum(amount) total,max("endedAt")-min("startedAt") span
      FROM "CommunityActivityEvent" WHERE "personId"=${id} GROUP BY day,kind
    ), community AS (
      SELECT coalesce(sum(total) FILTER (WHERE kind='chat'),0)::int AS messages,
        count(*) FILTER (WHERE kind='chat' AND total>=${rules.chatMessages} AND span>=${rules.chatSpanMs} * interval '1 millisecond')::int AS days,
        floor(coalesce(sum(total) FILTER (WHERE kind='voice'),0)/3600000)::int AS hours,
        coalesce(sum(total) FILTER (WHERE kind='announcement'),0)::int AS announcements,
        coalesce(sum(total) FILTER (WHERE kind='event'),0)::int AS parties FROM activity
    ), credits AS (
      SELECT count(*) FILTER (WHERE source='daily' AND amount>0)::int AS daily,
        coalesce(sum(-amount) FILTER (WHERE source='breach' AND amount<0),0)::int AS breach
      FROM "PullCapsuleTransaction" WHERE "personId"=${id}
    ), completed_days AS (
      SELECT DISTINCT mode,date::date AS day FROM "GarticdleRun"
      WHERE player=${twitchId??null} AND "wonAt" IS NOT NULL AND date<=${parisDate(Date.now())} AND mode IN ('classic','pixel')
    ), wins AS (
      SELECT mode,day-(row_number() OVER (PARTITION BY mode ORDER BY day))::int AS run FROM completed_days
    ), streaks AS (
      SELECT mode,count(*) AS days FROM wins GROUP BY mode,run
    ), dailies AS (
      SELECT mode,sum(days)::int AS wins,max(days)::int AS best FROM streaks GROUP BY mode
    )
    SELECT coalesce((SELECT jsonb_agg(r) FROM roster r),'[]'::jsonb) roster,
      coalesce((SELECT jsonb_agg(i) FROM inventory i),'[]'::jsonb) inventory,
      coalesce((SELECT jsonb_agg(p) FROM pulls p),'[]'::jsonb) pulls,
      coalesce((SELECT jsonb_agg(s) FROM stream s),'[]'::jsonb) stream,
      event_grants.events,event_grants.upmans AS "eventUpmans",
      (SELECT count(*)::int FROM "Upman" WHERE "creatorPersonId"=${id} AND "dexVisibility"='PUBLIC' AND rarity<>'Secret') creations,
      (SELECT count(*)::int FROM "UpmanSubmission" WHERE "userId"=${userId}) submissions,
      (SELECT count(*)::int FROM "PersonArtwork" WHERE "personId"=${id}) art,
      (SELECT count(*)::int FROM "GarticdleOC" WHERE "submittedBy"=${twitchId??null} AND active AND NOT deleted) ocs,
      community.*,credits.*,coalesce((SELECT jsonb_agg(d) FROM dailies d),'[]'::jsonb) dailies
    FROM event_grants CROSS JOIN community CROSS JOIN credits
  `;
  if(!row)throw new Error("Quest metrics unavailable");
  const {roster,inventory,pulls,stream,dailies:daily}=row;
  const count=(kind:"CHECK_IN"|"FIRST")=>userId?stream.find(entry=>entry.kind===kind)?.count??0:null;
  const total = roster.reduce((sum, row) => sum + row.count, 0);
  const values: Record<string, number | null> = {
    collector: userId && total ? Math.floor(inventory.reduce((sum,row) => sum + row.count, 0) * 100 / total) : null,
    explorer: userId ? pulls.reduce((sum,row) => sum + row.total, 0) : null,
    duplicates: userId ? pulls.reduce((sum,row) => sum + row.duplicates, 0) : null,
    "lucky-one": userId ? Number(pulls.some(row => row.rarity === "Legendary" && row.total > 0)) : null,
    creations:row.creations, submissions:userId?row.submissions:null, art:row.art, ocs:twitchId?row.ocs:null, first: count("FIRST"), check: count("CHECK_IN"),
    chatter: row.messages, regular: row.days, voyager: row.hours, supporter: row.announcements,
    party: row.parties, connected: Number(Boolean(person.firstDiscordLinkedAt)),
    "community-rewards": row.daily, breach: row.breach,
    events: userId ? row.events : null, "event-collection": userId ? row.eventUpmans : null,
  };
  for (const rarity of ["Common","Rare","Epic","Mythic","Legendary"]) {
    const key = rarity.toLowerCase();
    const available = roster.find(row => row.rarity === rarity)?.count;
    const owned = inventory.find(row => row.rarity === rarity)?.count ?? 0;
    const history = pulls.find(row => row.rarity === rarity);
    values["rarity-"+key] = userId && available ? Math.floor(owned * 100 / available) : null;
    values["discover-"+key] = userId ? history?.discovered ?? 0 : null;
    values["repeat-"+key] = userId ? history?.duplicates ?? 0 : null;
  }
  for (const mode of ["classic", "pixel"]) {
    const wins = daily.find(row => row.mode === mode);
    values[mode] = twitchId ? wins?.wins ?? 0 : null;
    values[mode+"-streak"] = twitchId ? wins?.best ?? 0 : null;
  }
  return values;
}
