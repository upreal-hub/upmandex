"use client";
import { useState } from "react";
import Link from "next/link";
import EditorialText from "@/components/EditorialText";

const defaults: Record<string,object> = {
  homepage:{title:"Message from Upreal",body:"",visible:false},
  discord:{chatChannels:[],voiceChannels:[],excludedChannels:[],announcements:[],chatMessages:10,chatMinutes:15,voiceMinutes:15,announcementRequired:true},
  announcements:{title:"",body:"",destination:"site",published:false,startsAt:"",endsAt:"",pinned:false,eligible:false,channelId:""},
  events:{title:"",body:"",startsAt:"",endsAt:"",participants:[],capsules:0},
  breach:{paused:false,message:"Cloud Breach"}, quests:{target:10,capsules:1},
  "quest-families":{name:"New family",metric:"explorer",thresholds:[10,25],capsules:[1,5]},
  cosmetics:{name:"",color:"#8ddcff",description:""}, rewards:{firstEnabled:false,firstAmount:1,dailyAmount:1},
  settings:{siteTitle:"UPMANDEX",supportMessage:""},
};
const singletons=new Set(["homepage","discord","breach","rewards","settings"]);
const reports=new Set(["dashboard","health","logs","members","capsules"]);
const sample={people:[],amount:1,reason:""};

function parseDraft(draft: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(draft);
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export default function Workspace({section}:{section:string}) {
  const [key,setKey]=useState(singletons.has(section)?"default":"");
  const [search,setSearch]=useState("");
  const [revision,setRevision]=useState(0);
  const [draft,setDraft]=useState(JSON.stringify(defaults[section]??sample,null,2));
  const [result,setResult]=useState<unknown>(null);
  const [records,setRecords]=useState<{key:string;revision:number}[]>([]);
  const [questLevels,setQuestLevels]=useState<{key:string;label:string;revision:number;data:{target:number;capsules:number}}[]>([]);
  const [ticket,setTicket]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [repair,setRepair]=useState({userId:"",twitchUserId:""});
  const fields = parseDraft(draft);
  function changeField(name: string, value: unknown) {
    setDraft(JSON.stringify({ ...fields, [name]: value }, null, 2));
    setTicket("");
  }

  async function send(query:string, body?:object) {
    if(busy)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/admin/workspace"+query,body?{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
      }:undefined);
      const data=await response.json();
      if(!response.ok)throw new Error(data.error??"Administration unavailable.");
      if(data.confirmation){setTicket(data.confirmation);setResult(data.command);return;}
      if(Array.isArray(data.records))setRecords(data.records);
      if(Array.isArray(data.questLevels))setQuestLevels(data.questLevels);
      if(data.record){setDraft(JSON.stringify(data.record.data,null,2));setRevision(data.record.revision);}else if("record" in data){setRevision(0);setDraft(JSON.stringify(defaults[section]??sample,null,2));}
      if(typeof data.revision==="number")setRevision(data.revision);
      setResult(data);
      if(body){setTicket("");setMessage("Operation recorded.");}
    }catch(error){setMessage(error instanceof Error?error.message:"Administration unavailable.");}
    finally{setBusy(false);}
  }
  async function preview() {
    try{
      await send("",section==="capsules"?{...JSON.parse(draft),action:"capsules"}:
        {action:"save",scope:section,key,revision,data:JSON.parse(draft)});
    }catch{setMessage("Enter valid JSON.");}
  }

  return <section className="admin-panel space-y-3">
    <h2 className="text-xl font-bold capitalize">{section}</h2>
    {reports.has(section) && <>
      {(section==="members"||section==="capsules") && <label>{section==="members"?"Search login or stable ID":"Person ID"} <input
        className="rounded border px-2" value={search} onChange={event=>setSearch(event.target.value)} /></label>}
      <button className="ml-2 underline" disabled={busy} onClick={()=>void send("?view="+section+
        (section==="members"?"&q="+encodeURIComponent(search):section==="capsules"?"&person="+encodeURIComponent(search):""))}>Load {section}</button>
    </>}
    {section==="members"&&<div className="flex flex-wrap gap-2">
      <label>Internal user ID <input className="rounded border px-2" value={repair.userId} onChange={event=>setRepair({...repair,userId:event.target.value})} /></label>
      <label>Twitch ID <input className="rounded border px-2" value={repair.twitchUserId} onChange={event=>setRepair({...repair,twitchUserId:event.target.value})} /></label>
      <button disabled={busy} className="underline" onClick={()=>void send("",{action:"repair",...repair})}>Review missing profile repair</button>
    </div>}
    {!reports.has(section)&&<div className="flex flex-wrap gap-2">
      {section==="quests"&&<button disabled={busy} className="admin-primary" onClick={()=>void send("?view=quest-catalog")}>Browse quest levels</button>}
      <label>Record key <input className="rounded border px-2" value={key} readOnly={singletons.has(section)} onChange={event=>{
        setKey(event.target.value);setRevision(0);setDraft(JSON.stringify(defaults[section],null,2));setTicket("");
      }} /></label>
      <button disabled={busy||!key} className="underline" onClick={()=>void send("?scope="+section+"&key="+encodeURIComponent(key))}>Load record</button>
      {!singletons.has(section)&&<button disabled={busy} className="underline" onClick={()=>void send("?scope="+section)}>List records</button>}
      {section==="announcements"&&<button disabled={busy} className="underline" onClick={()=>void send("?view=discord-deliveries")}>View Discord deliveries</button>}
      {section==="breach"&&<button disabled={busy} className="underline" onClick={()=>void send("?view=breach")}>Check current eligibility</button>}
      {section==="events"&&<button disabled={busy||!revision} className="underline" onClick={()=>void send("",{action:"event-rewards",key,revision})}>Review event rewards</button>}
    </div>}
    {section==="quests"&&questLevels.length>0&&<label className="admin-field">Quest level <select value={key} onChange={event=>{const level=questLevels.find(item=>item.key===event.target.value);if(!level)return;setKey(level.key);setRevision(level.revision);setDraft(JSON.stringify(level.data,null,2));setTicket("");}}><option value="">Select a quest level</option>{questLevels.map(level=><option key={level.key} value={level.key}>{level.label}</option>)}</select></label>}
    {records.length>0&&<div className="admin-records">{records.map(record=><button key={record.key} type="button" disabled={busy} aria-pressed={key===record.key} onClick={()=>{setKey(record.key);setTicket("");void send("?scope="+section+"&key="+encodeURIComponent(record.key));}}>{record.key}</button>)}</div>}
    {(!reports.has(section)||section==="capsules") && <>
      {fields && <div className="admin-fields">
        {Object.entries(fields).map(([field, value]) => {
          const label = field.replace(/([a-z])([A-Z])/g, "$1 $2");
          const style = "block w-full rounded border p-2";
          return <label key={field} className="admin-field capitalize">{label}
            {typeof value === "boolean" ? <input className="ml-2" type="checkbox" checked={value} onChange={e=>changeField(field,e.target.checked)} />
              : typeof value === "number" ? <input className={style} type="number" value={value} onChange={e=>{ if(Number.isFinite(e.target.valueAsNumber))changeField(field,e.target.valueAsNumber); }} />
              : typeof value === "string" && field === "body" ? <textarea className={style} rows={5} value={value} onChange={e=>changeField(field,e.target.value)} />
              : typeof value === "string" && field==="destination" ? <select value={value} onChange={e=>changeField(field,e.target.value)}>{["site","discord","both"].map(option=><option key={option}>{option}</option>)}</select> : typeof value === "string" ? <input className={style} value={value} onChange={e=>changeField(field,e.target.value)} />
              : Array.isArray(value) ? <ArrayField key={key+":"+field+":"+revision} values={value} numeric={field==="thresholds"||field==="capsules"} onChange={next=>changeField(field,next)}/>:<code className="block text-sm">Unsupported field</code>}
          </label>;
        })}
      </div>}
      <details>
        <summary>Advanced JSON</summary>
        <textarea aria-label="Record JSON" className="block w-full rounded border p-2 font-mono" rows={10} value={draft} onChange={event=>{setDraft(event.target.value);setTicket("");}} />
      </details>
      <button disabled={busy} className="admin-primary" onClick={()=>void preview()}>Review changes</button>
    </>}
    {(section==="homepage"||section==="announcements")&& <EditorialPreview draft={draft} />}
    {ticket&&<div className="rounded border p-2">
      <p>Review the operation below. Confirmation expires after two minutes.</p>
      <button disabled={busy} className="mr-3 font-bold underline" onClick={()=>void send("",{confirmation:ticket})}>Confirm operation</button>
      <button className="underline" onClick={()=>setTicket("")}>Cancel</button>
    </div>}
    <p role="status">{message}</p>
    {result!==null&&<AdminResults result={result} onMember={(id,twitch)=>{setRepair({userId:id,twitchUserId:twitch});setTicket("");}}/>}
  </section>;
}

function EditorialPreview({draft}:{draft:string}) {
  const data = parseDraft(draft);
  if (!data) return null;
  return <details><summary>Editorial preview</summary><h3>{typeof data?.title==="string"?data.title:""}</h3>
    <EditorialText body={typeof data?.body==="string"?data.body:""} /></details>;
}


function ArrayField({values,numeric,onChange}:{values:unknown[];numeric:boolean;onChange:(next:string[]|number[])=>void}){
 const [raw,setRaw]=useState(values.join("\n"));
 return <textarea rows={4} value={raw} placeholder="One value per line" onChange={e=>{const text=e.target.value;setRaw(text);const parts=text.split(/[\n,]/).map(v=>v.trim()).filter(Boolean);if(numeric){if(parts.every(v=>/^\d+$/.test(v)))onChange(parts.map(Number));}else onChange(parts);}}/>;
}
function AdminResults({result,onMember}:{result:unknown;onMember:(id:string,twitch:string)=>void}){
 if(!result||typeof result!=="object")return null;
 const data=result as Record<string,unknown>;
 if(Array.isArray(data.accounts))return <ul className="admin-rows">{data.accounts.map((account:Record<string,unknown>)=><li key={String(account.id)}><div><strong>{String(account.twitchLogin)}</strong><p>{account.person?"Profile linked":"Profile missing"}</p></div>{Boolean(account.person)&&typeof account.person==="object"&&account.person!==null&&"id" in account.person&&<Link className="button" href={`/people/${String(account.person.id)}`}>View profile</Link>}{!account.person&&typeof account.twitchUserId==="string"&&<button onClick={()=>onMember(String(account.id),String(account.twitchUserId))}>Review repair</button>}</li>)}</ul>;
 if(Array.isArray(data.operations)||Array.isArray(data.entries)||Array.isArray(data.deliveries)){
  const list=(data.operations??data.entries??data.deliveries) as Record<string,unknown>[];
  return <ul className="admin-rows">{list.map((row,i)=><li key={String(row.id??row.key??i)}><div>{Object.entries(row).filter(([key,value])=>!["id","actorId","details","key"].includes(key)&&typeof value!=="object").map(([key,value])=><p key={key}><strong>{key.replace(/([a-z])([A-Z])/g,"$1 $2")}</strong> {String(value)}</p>)}</div><details><summary>Details</summary><pre className="max-h-64 overflow-auto text-xs">{JSON.stringify(row,null,2)}</pre></details></li>)}</ul>;
 }
 return <div className="admin-metrics">{Object.entries(data).filter(([key,value])=>key!=="record"&&key!=="records"&&typeof value!=="object").map(([key,value])=><div key={key}><strong>{String(value)}</strong><span>{key.replace(/([a-z])([A-Z])/g,"$1 $2")}</span></div>)}<details><summary>Technical details</summary><pre className="max-h-64 overflow-auto text-xs">{JSON.stringify(result,null,2)}</pre></details></div>;
}


