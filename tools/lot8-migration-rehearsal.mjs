// Local-only rehearsal; PGlite is in memory, never connects to PostgreSQL/Neon.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";

const root="C:/workspace/Cloud-Upman-OAuth-Test/db";
const {PGlite}=await import(pathToFileURL(resolve(root,"node_modules/@electric-sql/pglite/dist/index.js")).href);
const db=await PGlite.create();
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const migrations=readdirSync("prisma/migrations",{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name>="20261209120000").map(e=>e.name).sort();
const expected=[
 "20261209120000_discord_account_link","20261210120000_cloud_community_activity",
 "20261210150000_pull_capsules","20261211120000_quest_journal","20261211160000_admin_v07",
 "20261211170000_notification_reads","20261212120000_person_appearance","20261213120000_quest_capsule_three",
];
assert.deepEqual(migrations,expected);
async function originalColumns(){
 const {rows}=await db.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name,ordinal_position");
 const tables=new Map();
 for(const row of rows){if(!tables.has(row.table_name))tables.set(row.table_name,[]);tables.get(row.table_name).push(row.column_name);}
 return tables;
}
async function fingerprint(tables){
 const result={};
 for(const [name,columns] of tables){
  // Select original columns only: added columns are checked independently.
  const {rows}=await db.query("SELECT row_to_json(t)::text AS row FROM (SELECT "+columns.map(quote).join(",")+" FROM "+quote(name)+") t ORDER BY row");
  result[name]={count:rows.length,digest:createHash("sha256").update(JSON.stringify(rows.map(r=>r.row))).digest("hex")};
 }
 return result;
}
try{
 await db.exec(readFileSync(resolve(root,"baseline.sql"),"utf8"));
 await db.exec(`
  INSERT INTO "SitePublication" ("id","status","version","history") VALUES ('anniversary','PUBLIC',7,'[{"fixture":true}]');
  INSERT INTO "User" ("id","twitchLogin","twitchUserId","displayName","role") VALUES
    ('fixture-user','fixture-login','11111','Fixture member','USER'),('fixture-admin','fixture-admin','22222','Fixture admin','ADMIN');
  INSERT INTO "ProfileCosmeticAsset" ("id","type","name","image","ownerUserId","updatedAt") VALUES
    ('fixture-bg','BACKGROUND','Fixture background','/fixture-background.png','fixture-user',CURRENT_TIMESTAMP);
  INSERT INTO "Person" ("id","displayName","userId","equippedTitleAchievementKey","equippedCustomBackgroundId","updatedAt") VALUES
    ('fixture-person','Fixture person','fixture-user','collector-10','fixture-bg',CURRENT_TIMESTAMP),
    ('fixture-historical','Fixture historical',NULL,NULL,NULL,CURRENT_TIMESTAMP);
  INSERT INTO "PersonAchievement" ("id","personId","achievementKey") VALUES ('fixture-achievement','fixture-person','collector-10');
  INSERT INTO "Upman" ("id","slug","name","image","rarity","creator","creatorPersonId","representedPersonId","ownersCount","firstOwner","dexVisibility") VALUES
    ('fixture-public','fixture-public','Public fixture','/fixture-public.png','Rare','Fixture','fixture-person','fixture-person',1,'fixture-login','PUBLIC'),
    ('fixture-secret','fixture-secret','Hidden fixture','/fixture-hidden.png','Secret','Fixture',NULL,NULL,0,NULL,'HIDDEN');
  INSERT INTO "Inventory" ("id","userId","upmanId") VALUES ('fixture-possession','fixture-user','fixture-public');
  INSERT INTO "PullEvent" ("id","requestId","result","userId","twitchUserId","twitchLogin","displayName","upmanId","upmanSlug","upmanName","upmanRarity","upmanImage","upmanCreator")
    VALUES ('fixture-pull','fixture-request','NEW','fixture-user','11111','fixture-login','Fixture member','fixture-public','fixture-public','Public fixture','Rare','/fixture-public.png','Fixture');
  INSERT INTO "PersonArtwork" ("id","personId","image","title","position") VALUES ('fixture-art','fixture-person','/fixture-art.png','Fixture art',0);
  INSERT INTO "UpmanSubmission" ("id","userId","name","description","image","contentFingerprint","updatedAt")
    VALUES ('fixture-submission','fixture-user','Fixture','Fixture','/fixture-submission.png','fixture-fingerprint',CURRENT_TIMESTAMP);
  INSERT INTO "GarticdleOC" ("id","name","creator","active","clues","crop","picture","pictureType","submittedBy")
    VALUES ('fixture-oc','Fixture OC','Fixture',true,'{}','{}',decode('010203','hex'),'image/png','11111');
  INSERT INTO "GarticdlePictureReview" ("ocId","revision","picture","pictureType","crop")
    VALUES ('fixture-oc','fixture-revision',decode('040506','hex'),'image/png','{}');
  INSERT INTO "GarticdleRun" ("date","mode","player","name","wonAt","attempts")
    VALUES ('2026-12-01','classic','11111','Fixture',CURRENT_TIMESTAMP,2);
 `);
 const tables=await originalColumns();
 const before=await fingerprint(tables);
 for(const migration of migrations){
  await db.exec("BEGIN;\n"+readFileSync(resolve("prisma/migrations",migration,"migration.sql"),"utf8")+"\nCOMMIT;");
  if(migration===expected[0]){
   // Models a partially deployed Discord link; second migration must backfill it
   // using the existing User -> Person relationship and leave no-profile link unverified.
   await db.exec(`UPDATE "User" SET "discordUserId"=CASE WHEN id='fixture-user' THEN '123456789012345678' ELSE '223456789012345678' END;`);
  }
  if(migration===expected[1]){
   const {rows}=await db.query(`SELECT count(*)::int AS n FROM "User" u JOIN "Person" p ON p.id=u."discordLinkedPersonId" WHERE u."discordLinkedSince" IS NOT NULL AND p."userId"=u.id AND p."firstDiscordLinkedAt" IS NOT NULL`);
   assert.equal(rows[0].n,1);
   const missing=await db.query(`SELECT count(*)::int AS n FROM "User" WHERE id='fixture-admin' AND "discordLinkedPersonId" IS NULL AND "discordLinkedSince" IS NULL`);
   assert.equal(missing.rows[0].n,1);
  }
  if(migration===expected[3]){
   await db.exec(`INSERT INTO "QuestLevelRecord" ("personId","levelKey","reachedAt","claimedAt","capsules") VALUES ('fixture-person','collector:3',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,5)`);
  }
 }
 assert.deepEqual(await fingerprint(tables),before,"An original column or row changed");
 const historical=await db.query(`SELECT capsules FROM "QuestLevelRecord" WHERE "personId"='fixture-person' AND "levelKey"='collector:3'`);
 assert.equal(historical.rows[0].capsules,5);
 await db.exec(`INSERT INTO "QuestLevelRecord" ("personId","levelKey","reachedAt","claimedAt","capsules") VALUES ('fixture-person','rarity-rare:1',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,3)`);
 const empty=await db.query(`SELECT (SELECT count(*)::int FROM "PullCapsuleBalance") AS balances,(SELECT count(*)::int FROM "PullCapsuleTransaction") AS transactions`);
 assert.deepEqual(empty.rows[0],{balances:0,transactions:0});
 console.log(JSON.stringify({migrations:migrations.length,legacyTables:tables.size,populatedLegacyTables:Object.values(before).filter(x=>x.count>0).length,legacyRowsUnchanged:true,discordStableLinkBackfill:true,unlinkedDiscordNotAssigned:true,historicalClaimPreserved:true,threeCapsuleConstraintAccepted:true,automaticCapsuleCredits:0,productionAccess:false}));
}finally{await db.close();}
