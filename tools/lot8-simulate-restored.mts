/**
 * Read-only final Quest Journal simulation on a dedicated LOCAL restored copy.
 * Never pass DATABASE_URL from Production or run via a tunnel/proxy.
 * Requires the owner-approved restore to database upmandex_lot8_restore, a
 * local restricted login lot8_reader, and LOT8_RESTORE_PASSWORD (local only).
 */
import * as nodeModule from "node:module";
import { createHash } from "node:crypto";
import type { ResolveFnOutput, ResolveHookContext } from "node:module";
type NextResolve=(specifier:string,context:ResolveHookContext)=>ResolveFnOutput;
const hooks=nodeModule as unknown as {registerHooks(options:{resolve(specifier:string,context:ResolveHookContext,next:NextResolve):ResolveFnOutput}):void};
hooks.registerHooks({resolve(s,c,n){return n(s==="server-only"?"next/dist/compiled/server-only/empty.js":s,c);}});
if(!process.env.LOT8_RESTORE_PASSWORD||process.env.VERCEL==="1"){
 console.error("A restricted local restore login is required.");process.exit(1);
}
// Constant host, port, role and database. No inherited connection information.
const url=new URL("postgresql://lot8_reader@127.0.0.1:55438/upmandex_lot8_restore");
url.password=process.env.LOT8_RESTORE_PASSWORD;
url.searchParams.set("sslmode","disable");
url.searchParams.set("options","-c default_transaction_read_only=on");
process.env.DATABASE_URL=url.href;
const {prisma}=await import("../lib/prisma");
const {simulateQuestCapsules}=await import("../lib/quest-journal");
const {effectiveQuestCatalog}=await import("../lib/admin-v07-store");
const {capsuleKey}=await import("../lib/pull-capsules");
try{
 const [guard]=await prisma.$queryRaw<{ready:boolean}[]>`
   SELECT current_database()='upmandex_lot8_restore' AND current_user='lot8_reader'
     AND current_setting('transaction_read_only')='on'
     AND coalesce(host(inet_server_addr()),'')='127.0.0.1' AS ready`;
 if(!guard?.ready)throw new Error("Wrong local target");
 const publication=await prisma.$queryRaw<{status:string}[]>`SELECT status FROM "SitePublication" WHERE id='anniversary'`;
 if(publication.length!==1||publication[0].status!=="PUBLIC")throw new Error("Publication not PUBLIC");
 const catalogue=await effectiveQuestCatalog(prisma);
 const active=catalogue.flatMap(f=>f.levels.filter(l=>!l.historicalOnly));
 const allowed=new Set(catalogue.flatMap(f=>f.levels.map(l=>l.id)));
 const max=active.reduce((sum,l)=>sum+l.reward.capsules,0);
 if(catalogue.length!==39||active.length!==154||max!==627)throw new Error("Unexpected effective catalogue");
 const fingerprint=async()=>{
  const [fp]=await prisma.$queryRaw<{levels:string;transactions:string;balances:string;cosmetics:string}[]>`
   SELECT (SELECT md5(coalesce(string_agg(to_jsonb(q)::text,',' ORDER BY "personId","levelKey"),'')) FROM "QuestLevelRecord" q) levels,
    (SELECT md5(coalesce(string_agg(to_jsonb(t)::text,',' ORDER BY key),'')) FROM "PullCapsuleTransaction" t) transactions,
    (SELECT md5(coalesce(string_agg(to_jsonb(b)::text,',' ORDER BY "personId"),'')) FROM "PullCapsuleBalance" b) balances,
    (SELECT md5(coalesce(string_agg(to_jsonb(a)::text,',' ORDER BY "personId"),'')) FROM "PersonAppearance" a) cosmetics`;
  return createHash("sha256").update(JSON.stringify(fp)).digest("hex");
 };
 const before=await fingerprint();
 const [counts]=await prisma.$queryRaw<{legacyAchievements:number;savedReached:number;savedClaimed:number;actualQuestCredits:number;allCredits:number;allDebits:number;available:number;balanceMismatch:number}[]>`
  SELECT (SELECT count(*)::int FROM "PersonAchievement") "legacyAchievements",
   (SELECT count(*)::int FROM "QuestLevelRecord" WHERE "claimedAt" IS NULL) "savedReached",
   (SELECT count(*)::int FROM "QuestLevelRecord" WHERE "claimedAt" IS NOT NULL) "savedClaimed",
   (SELECT coalesce(sum(amount),0)::int FROM "PullCapsuleTransaction" WHERE source='quest' AND amount>0) "actualQuestCredits",
   (SELECT coalesce(sum(amount),0)::int FROM "PullCapsuleTransaction" WHERE amount>0) "allCredits",
   (SELECT coalesce(sum(-amount),0)::int FROM "PullCapsuleTransaction" WHERE amount<0) "allDebits",
   (SELECT coalesce(sum(available),0)::int FROM "PullCapsuleBalance") available,
   (SELECT count(*)::int FROM (
      SELECT "personId",sum(amount) expected FROM "PullCapsuleTransaction" GROUP BY "personId"
    ) t FULL JOIN "PullCapsuleBalance" b USING ("personId")
    WHERE coalesce(t.expected,0)<>coalesce(b.available,0)) "balanceMismatch"`;
 const rows=await prisma.questLevelRecord.findMany({select:{personId:true,levelKey:true,claimedAt:true,capsules:true}});
 const credits=await prisma.pullCapsuleTransaction.findMany({where:{source:"quest"},select:{key:true,personId:true,eventId:true,amount:true}});
 const byKey=new Map(credits.map(c=>[c.key,c]));
 let unknownLevels=0,claimMismatch=0;
 const matched=new Set<string>();
 for(const row of rows){
  if(!allowed.has(row.levelKey))unknownLevels++;
  const key=capsuleKey("quest",row.personId,row.levelKey);
  const credit=byKey.get(key);
  if(row.claimedAt){
   if(!credit||credit.personId!==row.personId||credit.eventId!==row.levelKey||credit.amount!==row.capsules)claimMismatch++;
   else matched.add(key);
  }else if(credit)claimMismatch++;
 }
 const orphanCredits=credits.length-matched.size;
 let cursor:string|undefined,profiles=0,claimableLevels=0,claimableCapsules=0;
 let profilesConcerned=0,verifiedMembers=0,verifiedMembersConcerned=0,verifiedMemberCapsules=0,maximumMemberCapsules=0;
 let historicalProfilesConcerned=0,historicalProfileCapsules=0,maximumProfileCapsules=0,aboveActiveMaximum=0;
 const categories:Record<string,{levels:number;capsules:number}>={};
 for(;;){
  const page:{id:string;user:{twitchUserId:string|null}|null}[]=await prisma.person.findMany({where:cursor?{id:{gt:cursor}}:{},orderBy:{id:"asc"},take:100,select:{id:true,user:{select:{twitchUserId:true}}}});
  if(!page.length)break;
  for(const person of page){
   const result=await simulateQuestCapsules(person.id);profiles++;
   claimableLevels+=result.levels;claimableCapsules+=result.capsules;
   if(result.levels>0)profilesConcerned++;
   maximumProfileCapsules=Math.max(maximumProfileCapsules,result.capsules);
   if(result.capsules>max)aboveActiveMaximum++;
   if(person.user?.twitchUserId&&/^[1-9]\d*$/.test(person.user.twitchUserId)){
    verifiedMembers++;if(result.levels>0)verifiedMembersConcerned++;
    verifiedMemberCapsules+=result.capsules;maximumMemberCapsules=Math.max(maximumMemberCapsules,result.capsules);
   }else{if(result.levels>0)historicalProfilesConcerned++;historicalProfileCapsules+=result.capsules;}
   for(const [category,pending] of Object.entries(result.byCategory)){const x=categories[category]??={levels:0,capsules:0};x.levels+=pending.levels;x.capsules+=pending.capsules;}
  }
  cursor=page.at(-1)?.id;
 }
 const unchanged=before===await fingerprint();
 const newlyClaimable=claimableLevels-counts.savedReached;
 const anomalies={unknownLevels,claimMismatch,orphanCredits,balanceMismatch:counts.balanceMismatch,unmatchedReached:Math.max(0,-newlyClaimable)};
 console.log(JSON.stringify({profiles,families:catalogue.length,activeLevels:active.length,maxPerMember:max,legacyAchievements:counts.legacyAchievements,
  savedReachedUnclaimed:counts.savedReached,alreadyClaimedLevels:counts.savedClaimed,newlyClaimable:Math.max(0,newlyClaimable),claimableLevels,claimableCapsules,
  profilesConcerned,verifiedMembers,verifiedMembersConcerned,verifiedMemberCapsules,maximumMemberCapsules,
  averagePerVerifiedMember:verifiedMembers?verifiedMemberCapsules/verifiedMembers:0,
  averagePerConcernedMember:verifiedMembersConcerned?verifiedMemberCapsules/verifiedMembersConcerned:0,
  historicalProfilesConcerned,historicalProfileCapsules,maximumProfileCapsules,aboveActiveMaximum,
  actuallyCreditedQuestCapsules:counts.actualQuestCredits,allCredits:counts.allCredits,allDebits:counts.allDebits,availableBalance:counts.available,
  categories,anomalies,unchanged,creditsDuringSimulation:0}));
 if(!unchanged||Object.values(anomalies).some(v=>v!==0))process.exitCode=1;
}catch{
 // Do not log database errors, URLs, IDs or record contents.
 console.error("Lot 8 restored-copy verification failed; no production connection attempted.");process.exitCode=1;
}finally{await prisma.$disconnect();}
