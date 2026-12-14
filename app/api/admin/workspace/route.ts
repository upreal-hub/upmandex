import {databaseHealth} from "@/lib/database-health";
import { requireAdmin } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { breachStatus } from "@/lib/cloud-breach";
import { adminScopes, recordKey } from "@/lib/admin-v07-config";
import { AdminConflict, commitAdminCommand, effectiveQuestCatalog, parseAdminCommand, previewAdminCommand, readAdminConfirmation, readAdminRecord } from "@/lib/admin-v07-store";

const reply=(data:object,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request:Request) {
  try {
    const auth=await requireAdmin();
    if(!auth.ok)return auth.response;
    const params=new URL(request.url).searchParams;
    switch(params.get("view")){
      case "quest-catalog": {
        const families=await effectiveQuestCatalog(prisma);
        const overrides=await prisma.adminRecord.findMany({where:{scope:"quests"},select:{key:true,revision:true}});
        const revisions=new Map(overrides.map(row=>[row.key,row.revision]));
        return reply({questLevels:families.flatMap(family=>family.levels.map((level,index)=>({key:level.id,label:`${family.category} · ${family.name} · ${level.historicalOnly?"Historical level":"Level "+(index+1)}`,revision:revisions.get(level.id)??0,data:{target:level.target,capsules:level.reward.capsules}})))});
      }
      case "dashboard":{
        const [result]=await prisma.$queryRaw<{ users:number; people:number; upmans:number; missingPerson:number; submissions:number }[]>`
          SELECT (SELECT count(*)::int FROM "User") users,(SELECT count(*)::int FROM "Person") people,
            (SELECT count(*)::int FROM "Upman") upmans,(SELECT count(*)::int FROM "UpmanSubmission" WHERE status='PENDING') submissions,
            (SELECT count(*)::int FROM "User" u WHERE u."twitchUserId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "Person" p WHERE p."userId"=u.id)) "missingPerson"
        `;
        return reply(result);
      }
      case "health": {
        const [check]=await prisma.$queryRaw<{ missing:number; staleDiscord:number; balances:number }[]>`
          SELECT (SELECT count(*)::int FROM "User" u WHERE u."twitchUserId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "Person" p WHERE p."userId"=u.id)) missing,
            (SELECT count(*)::int FROM "User" u LEFT JOIN "Person" p ON p."userId"=u.id WHERE u."discordUserId" IS NOT NULL
              AND (u."discordLinkedSince" IS NULL OR p.id IS NULL OR p.id IS DISTINCT FROM u."discordLinkedPersonId")) "staleDiscord",
            (SELECT count(*)::int FROM "PullCapsuleBalance" b LEFT JOIN
              (SELECT "personId",sum(amount) total FROM "PullCapsuleTransaction" GROUP BY "personId") t ON t."personId"=b."personId"
              WHERE b.available<>coalesce(t.total,0)) balances
        `;
        return reply({database:"reachable",...check,queryDiagnostics:databaseHealth(),integrations:{
          twitch:{configured:Boolean(process.env.AUTH_TWITCH_ID&&process.env.AUTH_TWITCH_SECRET),status:"not-probed"},
          discord:{configured:Boolean(process.env.CLOUD_UPMAN_ACTIVITY_GUILD_ID&&process.env.CLOUD_UPMAN_API_SECRET),status:"not-probed"},
          streamerBot:{configured:Boolean(process.env.STREAMERBOT_SECRET),status:"not-probed"},
          obs:{configured:Boolean(process.env.STREAM_CHAT_SECRET),status:"not-probed"},
        }});
      }
      case "members":{
        const q=(params.get("q")??"").trim().slice(0,40);
        if(!q)return reply({accounts:[]});
        const exact=/^[1-9]\d{0,29}$/.test(q);
        const accounts=await prisma.user.findMany({where:exact?{OR:[{twitchUserId:q},{discordUserId:q}]}:{twitchLogin:{startsWith:q,mode:"insensitive"}},
          take:20,orderBy:{twitchLogin:"asc"},select:{id:true,twitchLogin:true,twitchUserId:true,discordUserId:true,
            discordLinkedPersonId:true,person:{select:{id:true,displayName:true,equippedTitleAchievementKey:true}},_count:{select:{inventory:true}}}});
        return reply({accounts});
      }
      case "logs":
        return reply({operations:await prisma.adminOperation.findMany({take:50,orderBy:[{createdAt:"desc"},{id:"desc"}]})});
      case "breach":
        return reply({status:await breachStatus()});
      case "discord-deliveries":
        return reply({ deliveries:await prisma.adminRecord.findMany({where:{scope:"discord-deliveries"},take:40,
          orderBy:{updatedAt:"desc"},select:{key:true,data:true,updatedAt:true}}) });
      case "capsules":{
        const id=params.get("person")??"";
        if(!recordKey.test(id))return reply({error:"Enter a stable Person ID."},400);
        const [balance,entries]=await Promise.all([
          prisma.pullCapsuleBalance.findUnique({where:{personId:id},select:{available:true}}),
          prisma.pullCapsuleTransaction.findMany({where:{personId:id},take:50,orderBy:[{createdAt:"desc"},{key:"desc"}],
            select:{amount:true,reason:true,source:true,createdAt:true}}),
        ]);
        return reply({available:balance?.available??0,entries});
      }
      default:{
        const scope=adminScopes.find(value=>value===params.get("scope"));
        const key=params.get("key");
        if(!scope)return reply({error:"Unknown section."},400);
        if(!key)return reply({records:await prisma.adminRecord.findMany({where:{scope},orderBy:{updatedAt:"desc"},take:40,select:{key:true,revision:true}})});
        if(!recordKey.test(key))return reply({error:"Invalid key."},400);
        return reply({record:await readAdminRecord(scope,key)});
      }
    }
  } catch { return reply({error:"Administration data is unavailable."},503); }
}

export async function POST(request:Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"Invalid origin."},403);
  try{
    const auth=await requireAdmin();
    if(!auth.ok)return auth.response;
    const raw=await request.text();
    if(raw.length>45000)return reply({error:"Request is too large."},413);
    const input=JSON.parse(raw);
    if(input?.confirmation){
      const plan=readAdminConfirmation(input.confirmation,auth.user.id);
      if(!plan)return reply({error:"Confirmation expired or invalid."},400);
      return reply(await commitAdminCommand(plan));
    }
    const command=parseAdminCommand(input);
    if(!command)return reply({error:"Invalid fields or scope."},400);
    return reply({command,confirmation:previewAdminCommand(command,auth.user.id)});
  }catch(error){
    if(error instanceof AdminConflict)return reply({error:error.message},409);
    if(error instanceof SyntaxError)return reply({error:"Invalid JSON."},400);
    return reply({error:"The operation could not be completed."},503);
  }
}
