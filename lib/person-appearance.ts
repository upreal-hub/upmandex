import "server-only";
import {prisma} from "@/lib/prisma";
import {effectiveQuestCatalog} from "@/lib/admin-v07-store";
import {defaultAppearance,validAppearanceCrop,type AppearancePrefs,type AppearanceSlot,type QuestCosmetic} from "@/lib/appearance-model";
import type {Prisma} from "@/app/generated/prisma/client";

export function normalizeAppearance(row:Partial<Record<keyof AppearancePrefs,unknown>>|null|undefined):AppearancePrefs {
 return {representation:typeof row?.representation==="string"?row.representation:"auto",
  questBackground:typeof row?.questBackground==="string"?row.questBackground:null,questGlow:typeof row?.questGlow==="string"?row.questGlow:null,questTitle:typeof row?.questTitle==="string"?row.questTitle:null,
  chat:validAppearanceCrop(row?.chat)?row.chat:defaultAppearance.chat,card:validAppearanceCrop(row?.card)?row.card:defaultAppearance.card};
}
export async function appearanceCatalog(tx:Prisma.TransactionClient,personId:string):Promise<QuestCosmetic[]> {
 const [catalog,records]=await Promise.all([effectiveQuestCatalog(tx),tx.questLevelRecord.findMany({where:{personId},select:{levelKey:true,claimedAt:true}})]);
 const states=new Map(records.map(r=>[r.levelKey,r]));
 return catalog.flatMap(f=>f.levels.filter(l=>!l.historicalOnly||states.has(l.id)).map(l=>({levelId:l.id,state:states.get(l.id)?.claimedAt?"Unlocked":states.has(l.id)?"Reward Available":"Locked",background:l.reward.background,glow:l.reward.glow,title:l.reward.title})));
}
export async function readAppearance(personId:string) {
 const [prefs,catalog]=await Promise.all([prisma.personAppearance.findUnique({where:{personId}}),appearanceCatalog(prisma,personId)]);
 return {prefs:normalizeAppearance(prefs),catalog};
}
export async function resolveQuestAppearance(personId:string,prefs:AppearancePrefs) {
 if(!prefs.questBackground&&!prefs.questGlow&&!prefs.questTitle)return {background:null,glow:null,title:null};
 const ids=[prefs.questBackground,prefs.questGlow,prefs.questTitle].filter((id):id is string=>Boolean(id));
 const families=await effectiveQuestCatalog(prisma);
 const levels=families.flatMap(f=>f.levels).filter(l=>ids.some(id=>[l.reward.background.id,l.reward.glow.id,l.reward.title.id].includes(id)));
 if(!levels.length)return {background:null,glow:null,title:null};
 const claims=await prisma.questLevelRecord.findMany({where:{personId,levelKey:{in:levels.map(l=>l.id)},claimedAt:{not:null}},select:{levelKey:true}});
 const unlocked=new Set(claims.map(c=>c.levelKey));
 const catalog=levels.filter(l=>unlocked.has(l.id)).map(l=>l.reward);
 return {background:catalog.find(item=>item.background.id===prefs.questBackground)?.background??null,
 glow:catalog.find(item=>item.glow.id===prefs.questGlow)?.glow??null,title:catalog.find(item=>item.title.id===prefs.questTitle)?.title??null};
}
export async function updateAppearance(personId:string,userId:string,input:unknown) {
 if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Invalid appearance settings.");
 const value=input as Record<string,unknown>;
 return prisma.$transaction(async tx=>{
   const [owner]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Person" WHERE id=${personId} AND "userId"=${userId} FOR UPDATE`;
   if(!owner)throw new Error("You can only customize your own profile.");
   let data:Prisma.PersonAppearanceUncheckedUpdateInput;
   if(value.action==="crop"&&(value.mode==="chat"||value.mode==="card")&&validAppearanceCrop(value.crop))data={[value.mode]:value.crop};
   else if(value.action==="represent"&&typeof value.slug==="string"&&value.slug.length<=120){
     if(value.slug!=="auto"&&value.slug!=="none"){
       const eligible=await tx.upman.findFirst({where:{slug:value.slug,dexVisibility:"PUBLIC",rarity:{not:"Secret"},OR:[{creatorPersonId:personId},{representedPersonId:personId}]},select:{id:true}});
       if(!eligible)throw new Error("Choose a public Upman created by or associated with your profile.");
     }
     data={representation:value.slug};
   }else if(value.action==="quest"&&["questBackground","questGlow","questTitle"].includes(String(value.slot))&&(value.id===null||typeof value.id==="string")){
     const slot=value.slot as AppearanceSlot;
     const key=slot==="questBackground"?"background":slot==="questGlow"?"glow":"title";
     if(value.id!==null&&!(await appearanceCatalog(tx,personId)).some(item=>item.state==="Unlocked"&&item[key].id===value.id))throw new Error("Claim this quest reward before equipping it.");
     data={[slot]:value.id};
   }else throw new Error("Invalid appearance settings.");
   const row=await tx.personAppearance.upsert({where:{personId},create:{personId,...data} as Prisma.PersonAppearanceUncheckedCreateInput,update:data});
   return normalizeAppearance(row);
 });
}
