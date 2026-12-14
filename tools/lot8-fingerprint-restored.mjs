// Only for the dedicated LOCAL PostgreSQL restore. No production connection option.
import pg from "pg";
import {readFileSync,writeFileSync,realpathSync,existsSync} from "node:fs";
import {resolve,dirname,relative,isAbsolute} from "node:path";
import {isDeepStrictEqual} from "node:util";
const [mode,manifestArg]=process.argv.slice(2);
if(!["before","after"].includes(mode)||!manifestArg||!process.env.LOT8_RESTORE_PASSWORD||process.env.VERCEL==="1"){
 console.error("Usage: lot8-fingerprint-restored.mjs before|after <private manifest path>. Local restore password required.");process.exit(1);
}
const manifest=resolve(manifestArg);
const parent=realpathSync(dirname(manifest));
const inside=(root,path)=>{const r=relative(root,path);return r===""||(!r.startsWith("..")&&!isAbsolute(r));};
// The manifest must stay in a dedicated private local folder, outside the Git repo.
const privateRoot="C:\\workspace\\UPMANDEX-Lot8-Private";
if(!existsSync(privateRoot)||!inside(realpathSync(privateRoot),parent)||inside(realpathSync(process.cwd()),parent)){
 console.error("Manifest must be stored in the dedicated private local folder.");process.exit(1);
}
const client=new pg.Client({host:"127.0.0.1",port:55438,database:"upmandex_lot8_restore",user:"lot8_reader",password:process.env.LOT8_RESTORE_PASSWORD,connectionTimeoutMillis:5000});
const quote=s=>'"'+s.replaceAll('"','""')+'"';
try{
 await client.connect();
 await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
 const guard=(await client.query("SELECT current_database()='upmandex_lot8_restore' AND current_user='lot8_reader' AND current_setting('transaction_read_only')='on' AND host(inet_server_addr())='127.0.0.1' AS ready")).rows[0];
 if(!guard.ready)throw new Error("Wrong target");
 const {rows}=await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND table_name<>'_prisma_migrations' ORDER BY table_name,ordinal_position");
 let originals={};
 for(const row of rows)(originals[row.table_name]??=[]).push(row.column_name);
 let previous;
 if(mode==="after"){previous=JSON.parse(readFileSync(manifest,"utf8"));originals=previous.columns;}
 else if(existsSync(manifest))throw new Error("Baseline manifest already exists");
 const tables={};
 for(const [name,columns] of Object.entries(originals)){
  const query="WITH rows AS (SELECT encode(sha256(convert_to(row_to_json(t)::text,'UTF8')),'hex') h FROM (SELECT "+
    columns.map(quote).join(",")+" FROM public."+quote(name)+") t) SELECT count(*)::text AS count,encode(sha256(convert_to(coalesce(string_agg(h,'' ORDER BY h),''),'UTF8')),'hex') digest FROM rows";
  tables[name]=(await client.query(query)).rows[0];
 }
 await client.query("ROLLBACK");
 if(mode==="before"){
  writeFileSync(manifest,JSON.stringify({columns:originals,tables},null,2),{flag:"wx",mode:0o600});
  console.log(JSON.stringify({tablesCompared:Object.keys(tables).length,baselineSaved:true}));
 }else{
  const changed=Object.keys(tables).filter(name=>!isDeepStrictEqual(tables[name],previous.tables[name]));
  console.log(JSON.stringify({tablesCompared:Object.keys(tables).length,changed,legacyDataUnchanged:changed.length===0}));
  if(changed.length)process.exitCode=1;
 }
}catch{
 console.error("Fingerprint verification failed; no database details logged.");process.exitCode=1;
}finally{await client.end().catch(()=>{});}
