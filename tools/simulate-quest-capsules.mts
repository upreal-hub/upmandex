import * as nodeModule from "node:module";
import type { ResolveFnOutput, ResolveHookContext } from "node:module";

type NextResolve = (specifier: string, context: ResolveHookContext) => ResolveFnOutput;
const hooks = nodeModule as unknown as {
  registerHooks(options: { resolve: (specifier: string, context: ResolveHookContext, next: NextResolve) => ResolveFnOutput }): void;
};
hooks.registerHooks({ resolve(specifier, context, next) {
  return next(specifier === "server-only" ? "next/dist/compiled/server-only/empty.js" : specifier, context);
} });

// Fixed isolated test socket. No inherited database URL or production fallback.
process.env.DATABASE_URL = "postgresql://postgres@127.0.0.1:55432/postgres?sslmode=disable";
const { prisma } = await import("../lib/prisma");
const { simulateQuestCapsules } = await import("../lib/quest-journal");
const { questCatalog, historicalQuestLevels } = await import("../lib/quest-catalog");
const { effectiveQuestCatalog } = await import("../lib/admin-v07-store");

try {
  const identity = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT current_database() = 'postgres' AND to_regclass('public."QuestLevelRecord"') IS NOT NULL AS ready
  `;
  if (!identity[0]?.ready) throw new Error("Isolated Quest Journal database unavailable.");
  const fingerprint=()=>prisma.$queryRaw<{ levels:string; transactions:string; balances:string; appearances:string }[]>`
    SELECT (SELECT md5(coalesce(string_agg(to_jsonb(q)::text,',' ORDER BY "personId","levelKey"),'')) FROM "QuestLevelRecord" q) levels,
      (SELECT md5(coalesce(string_agg(to_jsonb(t)::text,',' ORDER BY key),'')) FROM "PullCapsuleTransaction" t) transactions,
      (SELECT md5(coalesce(string_agg(to_jsonb(b)::text,',' ORDER BY "personId"),'')) FROM "PullCapsuleBalance" b) balances,
      (SELECT md5(coalesce(string_agg(to_jsonb(a)::text,',' ORDER BY "personId"),'')) FROM "PersonAppearance" a) appearances
  `;
  const before=JSON.stringify(await fingerprint());
  const catalogue=await effectiveQuestCatalog(prisma);
  const breakdown:Record<string,{families:number;activeLevels:number;maxCapsules:number;claimableLevels:number;claimableCapsules:number}>={};
  for(const family of catalogue){const active=family.levels.filter(level=>!level.historicalOnly);const row=breakdown[family.category]??={families:0,activeLevels:0,maxCapsules:0,claimableLevels:0,claimableCapsules:0};row.families++;row.activeLevels+=active.length;row.maxCapsules+=active.reduce((sum,level)=>sum+level.reward.capsules,0);}
  let cursor: string | undefined;
  let profiles = 0, levels = 0, capsules = 0;
  for (;;) {
    const rows: { id: string }[] = await prisma.person.findMany({ where: cursor ? { id: { gt: cursor } } : {},
      orderBy: { id: "asc" }, take: 100, select: { id: true } });
    if (!rows.length) break;
    for (const profile of rows) {
      const result = await simulateQuestCapsules(profile.id);
      profiles++;
      levels += result.levels;
      capsules += result.capsules;
      for(const [category,pending] of Object.entries(result.byCategory)){breakdown[category].claimableLevels+=pending.levels;breakdown[category].claimableCapsules+=pending.capsules;}
    }
    cursor = rows.at(-1)?.id;
  }
  const unchanged=before===JSON.stringify(await fingerprint());
  if(!unchanged)throw new Error("Quest persistence changed during simulation.");
  const effectiveActive=catalogue.flatMap(f=>f.levels.filter(l=>!l.historicalOnly));
  const changedThresholds=questCatalog.flatMap(f=>f.levels).filter(l=>effectiveActive.some(current=>current.id===l.id&&current.target!==l.target)).length;
  console.log(JSON.stringify({ profiles, families:catalogue.length, activeLevels:effectiveActive.length, retiredLevels:historicalQuestLevels.length,
    claimableLevels:levels, potentialCapsules:capsules, breakdown, localThresholdOverrides:changedThresholds, unchanged }));
} catch {
  console.error("Could not complete the isolated read-only simulation.");
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
