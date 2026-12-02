"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fields, fieldKeys, type Entry, type Field } from "@/lib/garticdle-fields";
import Editor from "./Editor";
import Portrait from "./Portrait";
import { Countdown } from "./Game";
import styles from "./game.module.css";

type Score = {position:number; name:string; avatar?:string; attempts:number; elapsedMs:number; you:boolean};
type Progress = {attempts:number;solved:boolean};
type Data = {entries?:Entry[]; entry?:Entry; filters?:Partial<Record<Field,string[]>>; total?:number; matched?:number; rows?:Score[]; personal?:Score; classic?:Progress; pixel?:Progress; endsAt?:number; date?:string; error?:string};

async function read(url:string, options?:RequestInit):Promise<Data> {
  const response=await fetch(url,options);
  const payload=await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(payload.error??"Could not load Garticdle.");
  return payload;
}

const endpoint="/api/garticdle/community";
const links=[["My OCs","my-ocs"],["OC Catalogue","catalogue"],["Leaderboards","leaderboards"],["Submit an OC","add"]];

export default function Community({view,id,initialMode="classic"}:{view:"home"|"mine"|"catalogue"|"board";id?:string;initialMode?:"classic"|"pixel"}) {
  const [data,setData]=useState<Data>();
  const [error,setError]=useState("");
  const [query,setQuery]=useState("");
  const [field,setField]=useState("");
  const [value,setValue]=useState("");
  const [page,setPage]=useState(1);
  const [mode,setMode]=useState<string>(initialMode);
  const [edit,setEdit]=useState<Entry>();
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(v=>v+1),[]);
  const params=new URLSearchParams(view==="home"?{view:"progress"}:view==="board"?{view,mode}:view==="mine"?{view}:id?{id}:{q:query,field,value,page:String(page)}).toString();
  useEffect(()=>{
    const controller=new AbortController();
    read(endpoint+"?"+params,{signal:controller.signal}).then(result=>{
      if(!controller.signal.aborted){setData(result);setError("");}
    }).catch(err=>{
      if(!controller.signal.aborted){setData(undefined);setError(err.message);}
    });
    return ()=>controller.abort();
  },[params,revision]);
  async function change(form:FormData) {
    setBusy(true);
    try { await read(endpoint,{method:"POST",body:form});setEdit(undefined);setError("");refresh(); }
    catch (err) {setError((err as Error).message);}
    finally {setBusy(false);}
  }
  const title={home:"Garticdle",mine:"My OCs",catalogue:"OC Catalogue",board:"Daily Leaderboards"}[view];
  return <main className={styles.page}><div className={styles.community}>
    {view!=="home"&&<Link className={styles.back} href="/garticdle">← Garticdle</Link>}
    <header className={styles.communityHero}><h1>{title}</h1>
      {view==="home"&&<p>Two daily puzzles from the Gartic Phone community.</p>}
      {data?.endsAt&&<Countdown until={data.endsAt} onEnd={refresh}/>}
    </header>
    {error&&<p role="alert">{error}</p>}
    {view==="home"&&<>
      <div className={styles.modeGrid}>{(["classic","pixel"] as const).map(key=><Link className={styles.modeCard} key={key} href={key==="pixel"?"/garticdle/pixel":"/garticdle/daily"}>
        <span aria-hidden="true">{key==="classic"?"✦":"▦"}</span><strong>{key==="classic"?"Classic Daily":"Pixel Daily"}</strong>
        <p>{key==="classic"?"Follow nine clues to find the mystery OC.":"Recognise a portrait as it comes into focus."}</p>
        <small>{data?.[key]?.solved?"Solved today":data?.[key]?.attempts?`${data[key].attempts} attempts`:"Play today's puzzle"} →</small>
      </Link>)}</div>
      <nav className={styles.communityNav} aria-label="Garticdle">{links.map(([label,slug])=><Link key={slug} href={"/garticdle/"+slug}>{label}</Link>)}</nav>
      <p className={styles.soon}>✧ More Coming</p>
    </>}
    {view==="mine"&&<><Link className={styles.action} href="/garticdle/add">Add an OC</Link>
      {edit?<Editor key={edit.id} entry={edit} records={data?.entries??[]} owner cancel={()=>setEdit(undefined)} save={change}/>:<div className={styles.ocGrid}>
        {data?.entries?.map(entry=><article key={entry.id} className={styles.ocCard}><Portrait character={entry}/><h2>{entry.name}</h2><p>{entry.active?"Active":"Pending approval"}</p>
          <div className={styles.adminToolbar}><button onClick={()=>setEdit(entry)} disabled={busy}>Edit</button><button disabled={busy} onClick={()=>{
            if(!window.confirm(`Withdraw ${entry.name} from the catalogue?`))return;
            const form=new FormData();form.set("id",entry.id);form.set("intent","delete");void change(form);
          }}>Withdraw</button></div></article>)}
      </div>}{data?.entries?.length===0&&<p>You have no OCs yet.</p>}</>}
    {view==="catalogue"&&(id?<><Link href="/garticdle/catalogue">← All OCs</Link>{data?.entry&&<article className={styles.ocCard}><Portrait character={data.entry}/>
      <h2>{data.entry.name}</h2><p>Created by {data.entry.creator}</p><dl className={styles.attributes}>{fieldKeys.map(key=><div key={key}><dt>{fields[key]}</dt><dd>{data.entry?.clues[key]?.join(", ")||"Unknown"}</dd></div>)}</dl></article>}</>:<>
      <div className={styles.filters}>
        <label>Search <input value={query} type="search" placeholder="OC or creator" onChange={event=>{setQuery(event.target.value);setPage(1);}}/></label>
        <label>Attribute <select value={field} onChange={event=>{setField(event.target.value);setValue("");setPage(1);}}><option value="">All attributes</option>{fieldKeys.map(key=><option key={key} value={key}>{fields[key]}</option>)}</select></label>
        {field&&<label>Value <select value={value} onChange={event=>{setValue(event.target.value);setPage(1);}}><option value="">All values</option>{data?.filters?.[field as Field]?.map(item=><option key={item}>{item}</option>)}</select></label>}
      </div>
      {data&&<p>{data.matched} of {data.total} active OCs</p>}
      <div className={styles.ocGrid}>{data?.entries?.map(entry=><Link key={entry.id} className={styles.ocCard} href={"/garticdle/catalogue?id="+encodeURIComponent(entry.id)}><Portrait character={entry}/><h2>{entry.name}</h2><p>{entry.creator}</p></Link>)}</div>
      <div className={styles.adminToolbar}><button disabled={page<=1} onClick={()=>setPage(page-1)}>Previous</button><button disabled={page*24>=(data?.matched??0)} onClick={()=>setPage(page+1)}>Next</button></div>
    </>)}
    {view==="board"&&<>
      <div className={styles.adminToolbar}>{["classic","pixel"].map(key=><button key={key} aria-pressed={mode===key} onClick={()=>{if(key!==mode){setData(undefined);setMode(key);}}}>{key==="classic"?"Classic Daily":"Pixel Daily"}</button>)}</div>
      {data&&<p>{data.date} · {data.personal?`Your position: #${data.personal.position}`:"Play with your Twitch account to record a ranked result."}</p>}
      {data?.rows?.length?<div className={styles.scoreWrap}><table className={styles.scores}><thead><tr><th>Rank</th><th>Player</th><th>Attempts</th><th>Time</th></tr></thead><tbody>
        {data.rows.map(score=><tr key={score.position} data-you={score.you}><td>{score.position}</td><td>
          {/* eslint-disable-next-line @next/next/no-img-element -- validated Twitch avatar from the server */}
          {score.avatar&&<img src={score.avatar} alt="" referrerPolicy="no-referrer"/>}{score.name}</td><td>{score.attempts}</td><td>{(score.elapsedMs/1000).toFixed(2)} s</td></tr>)}
      </tbody></table></div>:data&&<p>No ranked results yet.</p>}
    </>}
  </div></main>;
}
