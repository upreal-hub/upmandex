// Disposable PostgreSQL fixture. Never reads .env or connects to production.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const testRoot="C:/workspace/Cloud-Upman-OAuth-Test";
const {PGlite}=await import(pathToFileURL(resolve(testRoot,"db/node_modules/@electric-sql/pglite/dist/index.js")).href);
const {PGLiteSocketServer}=await import(pathToFileURL(resolve(testRoot,"db/node_modules/@electric-sql/pglite-socket/dist/index.js")).href);
Object.assign(process.env,{
 DATABASE_URL:"postgresql://postgres@127.0.0.1:55439/postgres?sslmode=disable",
 AUTH_TWITCH_ID:"fixture",AUTH_TWITCH_SECRET:"fixture",TWITCH_BROADCASTER_ID:"54321",
 STREAM_CHAT_SECRET:"fixture-lot7-chat",CAPSULE_FIRST_ENABLED:"1",CAPSULE_FIRST_AMOUNT:"1",
});
type Resolve=(specifier:string,context:object)=>object;
const {registerHooks}=nodeModule as typeof nodeModule & {registerHooks(options:{resolve:(specifier:string,context:object,next:Resolve)=>object}):{deregister():void}};
registerHooks({resolve(s,c,n){return n(s==="server-only"?"next/dist/compiled/server-only/empty.js":s,c);}});
const db=await PGlite.create();
await db.exec(readFileSync(resolve(testRoot,"db/baseline.sql"),"utf8"));
for(const migration of [
 "20261209120000_discord_account_link","20261210120000_cloud_community_activity",
 "20261210150000_pull_capsules","20261211120000_quest_journal","20261211160000_admin_v07",
 "20261212120000_person_appearance","20261213120000_quest_capsule_three",
])await db.exec(readFileSync(resolve("prisma/migrations",migration,"migration.sql"),"utf8"));
const server=new PGLiteSocketServer({db,host:"127.0.0.1",port:55439,maxConnections:10});
await server.start();
const {prisma}=await import("../lib/prisma");
const {POST}=await import("../app/api/twitch-achievement-events/route");
const {breachStatus}=await import("../lib/cloud-breach");
const {dueDiscordAnnouncements,reserveDiscordAnnouncement,finishDiscordAnnouncement,deliveredAnnouncementIds}=await import("../lib/admin-v07-store");
const original=globalThis.fetch;
let streamId:string|null=null, unavailable=false;
globalThis.fetch=async input=>{
 const url=String(input);
 if(url.startsWith("https://id.twitch.tv/"))return Response.json({access_token:"fixture",expires_in:1000});
 if(url.startsWith("https://api.twitch.tv/"))return unavailable?new Response(null,{status:503}):Response.json({data:streamId?[{id:streamId}]:[]});
 throw new Error("Unexpected external call in isolated test");
};
try{
 const user=await prisma.user.create({data:{twitchUserId:"11111",twitchLogin:"fixturelot7",displayName:"Fixture",person:{create:{displayName:"Fixture"}}},include:{person:true}});
 const personId=user.person!.id;
 const balance=async()=>(await prisma.pullCapsuleBalance.findUnique({where:{personId}}))?.available??0;
 const request=(kind:string,redemptionId:string,secret="fixture-lot7-chat")=>POST(new Request("http://localhost/api/twitch-achievement-events",{
  method:"POST",headers:{"Authorization":"Bearer "+secret,"Content-Type":"application/json"},
  body:JSON.stringify({kind,redemptionId,twitchUserId:"11111",twitchLogin:"fixturelot7",displayName:"Fixture",sessionId:"untrusted"}),
 }));
 assert.equal((await request("FIRST","auth","wrong")).status,401);
 assert.equal(await breachStatus(),"closed");
 assert.equal((await request("FIRST","offline")).status,409);
 assert.equal(await balance(),0);
 streamId="12345";assert.equal(await breachStatus(),"open");
 assert.equal((await (await request("FIRST","first")).json()).result,"recorded");
 assert.equal((await (await request("FIRST","first")).json()).result,"duplicate");
 assert.equal((await (await request("FIRST","second-redeem")).json()).result,"already-claimed");
 assert.equal(await balance(),1);
 assert.equal(await prisma.pullCapsuleTransaction.count({where:{personId,source:"first"}}),1);
 assert.equal((await (await request("CHECK_IN","check-in")).json()).result,"recorded");
 assert.equal((await (await request("CHECK_IN","check-in")).json()).result,"duplicate");
 assert.equal(await balance(),1);
 // The administrative record intentionally overrides environment defaults.
 await prisma.adminRecord.create({data:{scope:"rewards",key:"default",data:{firstEnabled:false,firstAmount:1,dailyAmount:1}}});
 streamId="12346";
 assert.equal((await (await request("FIRST","disabled")).json()).result,"recorded");
 assert.equal(await balance(),1);
 unavailable=true;
 assert.equal(await breachStatus(),"unavailable");
 assert.equal((await request("FIRST","unavailable")).status,503);
 assert.equal(await balance(),1);
 assert.equal(await prisma.inventory.count(),0);
 const now=Date.now(),channelId="123456789012345678";
 const announcementKey="fixture-lot7-announcement";
 await prisma.adminRecord.create({data:{scope:"announcements",key:announcementKey,data:{
   title:"Fixture",body:"No real Discord message",destination:"discord",published:true,
   startsAt:new Date(now-60_000).toISOString(),endsAt:new Date(now+600_000).toISOString(),
   pinned:false,eligible:true,channelId,
 }}});
 assert.ok((await dueDiscordAnnouncements()).some(row=>row.key===announcementKey));
 const delivery=await reserveDiscordAnnouncement(announcementKey);
 assert.ok(delivery);assert.equal(await reserveDiscordAnnouncement(announcementKey),null);
 const messageId=String(BigInt(now-1_420_070_400_000)*BigInt(4_194_304));
 assert.equal(await finishDiscordAnnouncement(announcementKey,delivery.deliveryId,{state:"sent",messageId}),true);
 assert.equal(await finishDiscordAnnouncement(announcementKey,delivery.deliveryId,{state:"sent",messageId}),false);
 assert.ok((await deliveredAnnouncementIds()).includes(messageId));
 assert.ok(!(await dueDiscordAnnouncements()).some(row=>row.key===announcementKey));
 console.log("First / Check-in / Breach: isolated real database; authorization, one capsule, stream uniqueness, replay, admin disable, offline/unavailable, zero possessions verified.");
 console.log("Discord announcement reservation, acknowledgement replay and delivery eligibility verified without connecting to Discord.");
}finally{
 globalThis.fetch=original;await prisma.$disconnect();await server.stop();await db.close();
}
