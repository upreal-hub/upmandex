import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { adminScopes, parseAdminRecord, recordKey, type AdminScope } from "@/lib/admin-v07-config";
import { capsuleKey, changeCapsules } from "@/lib/pull-capsules";
import { ensurePersonForTwitchSession } from "@/lib/twitch-identity";
import { createActivityLogData } from "@/lib/activity";
import { questCatalog, questFamily, questLevels, historicalQuestLevels } from "@/lib/quest-catalog";

export class AdminConflict extends Error {}
type Data = NonNullable<ReturnType<typeof parseAdminRecord>>;
type Command =
  | { action: "save"; scope: AdminScope; key: string; revision: number; data: Data }
  | { action: "capsules"; people: string[]; amount: number; reason: string }
  | { action: "repair"; twitchUserId: string; userId: string }
  | { action: "event-rewards"; key: string; revision: number };

export function parseAdminCommand(input: unknown): Command | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const x = input as Record<string, unknown>;
  if (x.action==="repair"){
    return typeof x.twitchUserId==="string" && /^[1-9]\d{0,29}$/.test(x.twitchUserId) &&
      typeof x.userId==="string" && recordKey.test(x.userId) ? {action:x.action,twitchUserId:x.twitchUserId,userId:x.userId} : null;
  }
  if (x.action === "capsules") {
    if (!Array.isArray(x.people) || !x.people.length || x.people.length > 40 || new Set(x.people).size !== x.people.length ||
      !x.people.every(id=>typeof id==="string" && recordKey.test(id)) || !Number.isInteger(x.amount) ||
      !x.amount || Math.abs(Number(x.amount)) > 10 || typeof x.reason !== "string" || !x.reason.trim() || x.reason.length > 160) return null;
    return { action:"capsules", people:[...x.people].sort(), amount:Number(x.amount), reason:x.reason.trim() };
  }
  if (typeof x.key !== "string" || !recordKey.test(x.key) || typeof x.revision !== "number" ||
    !Number.isSafeInteger(x.revision) || x.revision<0) return null;
  if (x.action==="event-rewards") return { action:x.action,key:x.key,revision:x.revision };
  const scope=adminScopes.find(value=>value===x.scope);
  if (x.action!=="save" || !scope) return null;
  if (["homepage","discord","rewards","breach","settings"].includes(scope) && x.key!=="default") return null;
  if (scope==="quests" && !questLevels.some(level=>level.id===x.key)) return null;
  if (scope==="cosmetics" && !questLevels.some(level=>Object.values(level.reward).some(asset=>
    typeof asset==="object" && asset.id===x.key))) return null;
  const data=parseAdminRecord(scope,x.data);
  if(scope==="quest-families"&&(!/^custom-[a-z0-9-]{1,60}$/.test(x.key)||!questCatalog.some(family=>family.key===data?.metric)))return null;
  return data ? {action:x.action,scope,key:x.key,revision:x.revision,data} : null;
}

function hmac(payload: string) {
  const secret=process.env.AUTH_SECRET;
  if (!secret) throw new Error("Confirmation unavailable");
  return createHmac("sha256",secret).update("admin-v07:"+payload).digest();
}

export function previewAdminCommand(command: Command, actorId: string, now=Date.now()) {
  const data=Buffer.from(JSON.stringify({id:randomUUID(),actorId,expires:now+120_000,command})).toString("base64url");
  return data+"."+hmac(data).toString("base64url");
}

export function readAdminConfirmation(token: unknown, actorId: string, now=Date.now()) {
  if (typeof token!=="string" || token.length>40000) return null;
  const [data,signature,...extra]=token.split(".");
  if (!data || !signature || extra.length) return null;
  const supplied=Buffer.from(signature,"base64url"), expected=hmac(data);
  if (supplied.length!==expected.length || !timingSafeEqual(supplied,expected)) return null;
  try {
    const plan=JSON.parse(Buffer.from(data,"base64url").toString("utf8"));
    return plan.actorId===actorId && plan.expires>now && plan.command ? plan as {
      id:string;actorId:string;expires:number;command:Command;
    } : null;
  } catch { return null; }
}

export async function readAdminRecord(scope: AdminScope | "discord-deliveries",key="default", db: Pick<Prisma.TransactionClient,"adminRecord">=prisma) {
  try {
    return await db.adminRecord.findUnique({where:{scope_key:{scope,key}},select:{data:true,revision:true}});
  } catch(error) {
    if ((error as {code?:string})?.code==="P2021") return null;
    throw error;
  }
}

export async function commitAdminCommand(plan: NonNullable<ReturnType<typeof readAdminConfirmation>>) {
  const {id, actorId, command}=plan;
  return prisma.$transaction(async tx=>{
    const author=await tx.user.findUnique({where:{id:actorId},select:{role:true,twitchLogin:true}});
    if(author?.role!=="ADMIN") throw new AdminConflict("Administrator permission changed.");
    const scope=command.action==="save"?command.scope:command.action;
    if(!(await tx.adminOperation.createMany({data:[{id,actorId,scope,details:command}],skipDuplicates:true})).count)return { replayed:true };
    if(command.action==="repair"){
      const [user]=await tx.$queryRaw<{ id:string; discordUserId:string|null; discordLinkedPersonId:string|null }[]>`
        SELECT id,"discordUserId","discordLinkedPersonId" FROM "User"
        WHERE id=${command.userId} AND "twitchUserId"=${command.twitchUserId} FOR UPDATE
      `;
      if(!user)throw new AdminConflict("The account identity changed. Review it manually.");
      const person=await tx.person.findUnique({where:{userId:user.id},select:{id:true}});
      if(person)return {repaired:false};
      if(user.discordUserId||user.discordLinkedPersonId)throw new AdminConflict("An existing Discord association needs manual review.");
      const repaired=await ensurePersonForTwitchSession(tx,command.twitchUserId);
      if(!repaired)throw new AdminConflict("The account needs manual review.");
      await tx.activityLog.create({data:createActivityLogData({
        action:"PERSON_CREATED",context:{origin:"ADMIN",actor:{id:actorId,twitchLogin:author.twitchLogin}},
        person:{id:repaired.person.id,displayName:repaired.displayName},metadata:{changes:["Created missing Person using verified Twitch identity"]},
      })});
      return {repaired:true};
    }
    if(command.action==="save"){
      const {scope,key,data,revision}=command;
      if(scope==="quest-families"){
        await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(7611600)`;
        if(revision===0&&await tx.adminRecord.count({where:{scope}})>=30)
          throw new AdminConflict("The workspace already contains 30 custom quest families.");
      }
      if(scope==="quest-families"&&revision>0){
        const old=await readAdminRecord(scope,key,tx);
        const previous=old&&parseAdminRecord(scope,old.data);
        if(!previous||previous.metric!==data.metric||(data.thresholds as number[]).length<(previous.thresholds as number[]).length)
          throw new AdminConflict("The metric and existing level IDs must be preserved.");
      }
      if(scope==="quests"){
        await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(7611600)`;
      }
      const updated=revision===0
        ? await tx.adminRecord.createMany({data:[{scope,key,data}],skipDuplicates:true})
        : await tx.adminRecord.updateMany({where:{scope,key,revision},data:{data,revision:{increment:1}}});
      if(!updated.count)throw new AdminConflict("This record changed. Reload before confirming.");
      if(scope==="quests"){
        const catalogue=await effectiveQuestCatalog(tx);
        if(catalogue.some(family=>{const active=family.levels.filter(level=>!level.historicalOnly);return active.some((level,i)=>i>0&&level.target<=active[i-1].target);} )){
          throw new AdminConflict("Each quest threshold must remain above the preceding level.");
        }
      }
      return {saved:true,revision:revision+1};
    }
    const event=command.action==="event-rewards"?await readAdminRecord("events",command.key,tx):null;
    const eventData=event && parseAdminRecord("events",event.data);
    if(command.action==="event-rewards"&&(!event||event.revision!==command.revision||!eventData||
        Date.parse(String(eventData.endsAt))>Date.now()||!eventData.capsules))throw new AdminConflict("The event must be complete and unchanged.");
    const people=command.action==="capsules"?command.people:[...(eventData!.participants as string[])].sort();
    const amount=command.action==="capsules"?command.amount:Number(eventData!.capsules);
    const reason=command.action==="capsules"?command.reason:"Community event reward";
    const eventId=command.action==="capsules"?id:"event:"+command.key;
    const paid=command.action==="event-rewards"?await tx.pullCapsuleTransaction.findMany({
      where:{eventId,source:"admin",personId:{in:people}},select:{personId:true},
    }):[];
    const pending=people.filter(personId=>!paid.some(row=>row.personId===personId));
    for(const personId of pending){
      const result=await changeCapsules(tx,{key:capsuleKey("admin-v07",eventId,personId),personId,amount,source:"admin",eventId,reason,actorId});
      if(result==="recorded"||result==="duplicate")continue;
      throw new AdminConflict(result==="balance-limit"?"At least one profile has an insufficient or invalid balance. No capsules changed.":"A recipient or prior reward could not be verified.");
    }
    return {completed:pending.length,alreadyPaid:paid.length};
  },{timeout:20_000});
}

export async function activeSiteAnnouncements(now = new Date().toISOString()) {
  try {
    return await prisma.$queryRaw<{ key:string; data: {title:string;body:string;pinned:boolean} }[]>`
      SELECT key, jsonb_build_object('title',data->'title','body',data->'body','pinned',data->'pinned') AS data
      FROM "AdminRecord" WHERE scope='announcements' AND data->>'destination' IN ('site','both')
        AND data->>'published'='true' AND data->>'startsAt' <= ${now} AND data->>'endsAt' > ${now}
      ORDER BY data->>'pinned' DESC, data->>'startsAt' DESC LIMIT 10
    `;
  } catch(error) {
    if((error as {code?:string})?.code==="P2021")return [];
    throw error;
  }
}

type HomepageSnapshot={configuration:{scope:string;data:unknown;updatedAt:string}[];announcements:{key:string;data:{title:string;body:string;pinned:boolean}}[]};
let homepageSnapshot:{digest:string;payload:HomepageSnapshot}|undefined;
export async function readPublicHomepage(now=new Date().toISOString()){
  const previous=homepageSnapshot;
  const [row]=await prisma.$queryRaw<{digest:string;payload:HomepageSnapshot|null}[]> `
    WITH configuration AS (
      SELECT scope,data,"updatedAt" AT TIME ZONE 'UTC' AS "updatedAt" FROM "AdminRecord" WHERE key='default'
      AND (scope='settings' OR (scope='homepage' AND data->>'visible'='true'))
    ), announcements AS (
      SELECT key,jsonb_build_object('title',data->'title','body',data->'body','pinned',data->'pinned') data,
        data->>'startsAt' starts,data->>'pinned' pinned FROM "AdminRecord"
      WHERE scope='announcements' AND data->>'destination' IN ('site','both') AND data->>'published'='true'
        AND data->>'startsAt'<=${now} AND data->>'endsAt'>${now} ORDER BY pinned DESC,starts DESC,key LIMIT 10
    ), payload AS (
      SELECT jsonb_build_object('configuration',coalesce((SELECT jsonb_agg(c ORDER BY scope) FROM configuration c),'[]'::jsonb),
        'announcements',coalesce((SELECT jsonb_agg(jsonb_build_object('key',key,'data',data) ORDER BY pinned DESC,starts DESC,key) FROM announcements),'[]'::jsonb)) body
    ), verified AS (SELECT body,encode(sha256(convert_to(body::text,'UTF8')),'hex') digest FROM payload)
    SELECT digest,CASE WHEN digest=${previous?.digest??""} THEN NULL ELSE body END payload FROM verified`;
  if(!row)throw new Error("Homepage unavailable");
  const payload=row.payload??(previous?.digest===row.digest?previous.payload:null);
  if(!payload)throw new Error("Invalid homepage snapshot");
  homepageSnapshot={digest:row.digest,payload};return payload;
}
let questConfigurationSnapshot:{digest:string;rows:{scope:string;key:string;data:unknown}[]}|undefined; 
export async function effectiveQuestCatalog(tx: Prisma.TransactionClient) {
  const snapshot=questConfigurationSnapshot;
  const [result]=await tx.$queryRaw<{digest:string;rows:{scope:string;key:string;data:unknown}[]|null}[]>`
    WITH payload AS (SELECT coalesce(jsonb_agg(jsonb_build_object('scope',scope,'key',key,'data',data) ORDER BY scope,key),'[]'::jsonb) rows
      FROM "AdminRecord" WHERE scope IN ('quests','cosmetics','quest-families')),
    verified AS (SELECT rows,encode(sha256(convert_to(rows::text,'UTF8')),'hex') digest FROM payload)
    SELECT digest,CASE WHEN digest=${snapshot?.digest??""} THEN NULL ELSE rows END rows FROM verified`;
  if(!result)throw new Error("Quest configuration unavailable");
  const rows=result.rows??(snapshot?.digest===result.digest?snapshot.rows:null);
  if(!rows)throw new Error("Invalid quest configuration snapshot");
  questConfigurationSnapshot={digest:result.digest,rows};
  const entries=new Map(rows.map(row=>[row.scope+":"+row.key,row.data]));
  const custom=rows.flatMap(row=>{
    if(row.scope!=="quest-families")return [];
    const config=parseAdminRecord("quest-families",row.data);
    const source=questCatalog.find(family=>family.key===config?.metric);
    if(!config||!source)return [];
    const family=questFamily(row.key,source.category,String(config.name),config.thresholds as number[]);
    return [{...family,metric:source.key,levels:family.levels.map((level,index)=>({
      ...level,reward:{...level.reward,capsules:(config.capsules as number[])[index]},
    }))}];
  });
  return [...questCatalog.map(family=>({...family,metric:family.key,levels:[...family.levels,...historicalQuestLevels.filter(level=>level.id.startsWith(family.key+":"))]})),...custom].map(family=>({...family,levels:family.levels.map(level=>{
    const config=parseAdminRecord("quests",entries.get("quests:"+level.id));
    const {background,glow,title}=level.reward;
    const bg=parseAdminRecord("cosmetics",entries.get("cosmetics:"+background.id));
    const light=parseAdminRecord("cosmetics",entries.get("cosmetics:"+glow.id));
    const heading=parseAdminRecord("cosmetics",entries.get("cosmetics:"+title.id));
    return {...level,target:config?Number(config.target):level.target,reward:{
      capsules:config?Number(config.capsules):level.reward.capsules,
      background:bg?{...background,name:String(bg.name),gradient:"linear-gradient(135deg,#10224b,"+bg.color+")"}:background,
      glow:light?{...glow,name:String(light.name),color:String(light.color)}:glow,
      title:heading?{...title,name:String(heading.name)}:title,
    }};
  })}));
}

type DiscordDelivery = { key:string; channelId:string; title:string; body:string; pinned:boolean; eligible:boolean };

export async function dueDiscordAnnouncements(now=new Date().toISOString()) {
  return prisma.$queryRaw<DiscordDelivery[]>`
    SELECT a.key,a.data->>'channelId' "channelId",a.data->>'title' title,a.data->>'body' body,
      a.data->>'pinned'='true' pinned,a.data->>'eligible'='true' eligible
    FROM "AdminRecord" a WHERE a.scope='announcements' AND a.data->>'published'='true'
      AND a.data->>'destination' IN ('discord','both') AND a.data->>'startsAt' <= ${now} AND a.data->>'endsAt' > ${now}
      AND NOT EXISTS (SELECT 1 FROM "AdminRecord" d WHERE d.scope='discord-deliveries' AND d.key=a.key)
    ORDER BY a.data->>'startsAt',a.key LIMIT 5
  `;
}

export async function reserveDiscordAnnouncement(key:string) {
  return prisma.$transaction(async tx=>{
    const row=await readAdminRecord("announcements",key,tx);
    const data=row && parseAdminRecord("announcements",row.data);
    const now=new Date().toISOString();
    if(!data||!data.published||data.destination==="site"||String(data.startsAt)>now||String(data.endsAt)<=now)return null;
    const deliveryId=randomUUID();
    const reserved=await tx.adminRecord.createMany({data:[{scope:"discord-deliveries",key,data:{
      state:"reserved",deliveryId,eligible:Boolean(data.eligible),channelId:String(data.channelId),
    }}],skipDuplicates:true});
    return reserved.count?{deliveryId,channelId:data.channelId,title:data.title,body:data.body,pinned:data.pinned,eligible:data.eligible}:null;
  });
}

export async function finishDiscordAnnouncement(key:string,deliveryId:string, result:{state:"sent"|"failed";messageId?:string}) {
  const previous=await readAdminRecord("discord-deliveries",key);
  const old=previous?.data as {state?:string;deliveryId?:string;eligible?:boolean;channelId?:string}|null;
  if(!old||old.state!=="reserved"||old.deliveryId!==deliveryId)return false;
  const updated=await prisma.adminRecord.updateMany({where:{scope:"discord-deliveries",key,revision:previous!.revision},
    data:{revision:{increment:1},data:{deliveryId,state:result.state,messageId:result.messageId??null,
      eligible:old.eligible===true,channelId:old.channelId??null}}});
  return updated.count===1;
}

export async function deliveredAnnouncementIds(db: Pick<Prisma.TransactionClient,"$queryRaw">=prisma) {
  const lower=new Date(Date.now()-48*60*60*1000);
  const rows=await db.$queryRaw<{id:string}[]>`
    SELECT data->>'messageId' AS id FROM "AdminRecord"
    WHERE scope='discord-deliveries' AND "updatedAt" >= ${lower}
      AND data->>'state' IN ('sent','expired') AND data->>'eligible'='true' LIMIT 100
  `;
  return rows.map(row=>row.id);
}

export async function dueDiscordExpirations(now=new Date().toISOString()) {
  return prisma.$queryRaw<{key:string;channelId:string;messageId:string;deliveryId:string}[]>`
    SELECT d.key,d.data->>'channelId' "channelId",d.data->>'messageId' "messageId",d.data->>'deliveryId' "deliveryId"
    FROM "AdminRecord" d JOIN "AdminRecord" a ON a.scope='announcements' AND a.key=d.key
    WHERE d.scope='discord-deliveries' AND d.data->>'state'='sent'
      AND (a.data->>'endsAt' <= ${now} OR a.data->>'published'='false')
    ORDER BY a.data->>'endsAt' LIMIT 5
  `;
}

export async function expireDiscordAnnouncement(key:string,deliveryId:string) {
  const previous=await readAdminRecord("discord-deliveries",key);
  const data=previous?.data as Record<string,Prisma.InputJsonValue>|undefined;
  if(!previous||data?.state!=="sent"||data.deliveryId!==deliveryId)return false;
  const update=await prisma.adminRecord.updateMany({where:{scope:"discord-deliveries",key,revision:previous.revision},
    data:{revision:{increment:1},data:{...data,state:"expired"}}});
  return update.count===1;
}
