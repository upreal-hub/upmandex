"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { classicVictorySize, cropImageStyle, portraitUrl, fieldKeys, fields, type Entry, type Field } from "@/lib/garticdle-fields";
import { normalize } from "@/lib/garticdle-search";
import type { Choice, DailyState } from "@/lib/garticdle";
import { makeResultCard, type CardPlayer, type Result } from "./result-card";
import Workshop from "./workshop";
import s from "./game.module.css";

const modes = ["Classic", "Pixel"] as const;
type Mode = typeof modes[number];
const navigation = ["Daily", "Leaderboards", "OC Catalogue", "My Statistics", "My OCs", "Submit an OC"] as const;
type View = typeof navigation[number] | "Play";
type Progress = {solved:boolean;attempts:number};
type Board = {rows:{position:number;name:string;avatar?:string;attempts:number;elapsedMs:number;you:boolean}[];personal?:{position:number};previous?:string};
type Stats = {player:CardPlayer;modes:Record<"classic"|"pixel",{wins:number;streak:number;average:number|null}>;history:Result[]};
type Community = {entries:Entry[];matched:number;total:number;filters:Record<Field,string[]>;page:number};
const fieldsWithCreator = ["Creator", ...fieldKeys.map(key=>fields[key])];
const matchTiles = {different:0,partial:1,exact:2,unknown:3};
const matchLabels = {different:"Different",partial:"Partial match",exact:"Match",unknown:"Unknown"};
const api="/api/garticdle";
const modeKey = (mode:Mode) => mode==="Classic" ? "classic":"pixel";
const find = (entry:Choice, query:string) => normalize(entry.name+" "+entry.creator).includes(normalize(query));
const picture = portraitUrl;

async function json<T>(url:string, options?:RequestInit):Promise<T> {
  const response=await fetch(url,options);
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(body.error??"Garticdle is unavailable.");
  return body;
}

export default function Game({initialView="Daily",initialMode="Classic",initialOC}:{initialView?:View;initialMode?:Mode;initialOC?:string}) {
  const [view,setView]=useState<View>(initialView);
  const [mode,setMode]=useState<Mode>(initialMode);
  const [rank,setRank]=useState<Mode>(initialMode);
  const [query,setQuery]=useState("");
  const [field,setField]=useState<Field|"">("");
  const [filter,setFilter]=useState("");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState<Entry>();
  const [detail,setDetail]=useState(initialOC);
  const [editing,setEditing]=useState<Entry>();
  const [history,setHistory]=useState<Result>();
  const [catalogue,setCatalogue]=useState<Community>();
  const [mine,setMine]=useState<Entry[]>();
  const [records,setRecords]=useState<{clues:Entry["clues"]}[]>([]);
  const [board,setBoard]=useState<Board>();
  const [stats,setStats]=useState<Stats>();
  const [progress,setProgress]=useState<Partial<Record<"classic"|"pixel",Progress>>>({});
  const [game,setGame]=useState<DailyState>();
  const [endsAt,setEndsAt]=useState(0);
  const [clock,setClock]=useState("—");
  const [message,setMessage]=useState("");
  const [notice,setNotice]=useState("");
  const [celebrate,setCelebrate]=useState(false);
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const pending=useRef(false);
  const heading=useRef<HTMLElement>(null);
  const modeEndpoint=mode==="Pixel"?api+"/pixel":api;
  const catalogueParams=new URLSearchParams({q:view==="OC Catalogue"?query:"",field,value:filter,page:String(page)}).toString();

  useEffect(()=>{
    if(!endsAt)return;
    const update=()=>{
      const seconds=Math.max(0,Math.ceil((endsAt-Date.now())/1000));
      setClock(new Date(seconds*1000).toISOString().slice(11,19));
      if(!seconds)setRevision(value=>value+1);
      return seconds;
    };
    if(!update())return;
    const timer=setInterval(()=>{if(!update())clearInterval(timer);},1000);
    return ()=>clearInterval(timer);
  },[endsAt]);

  useEffect(()=>{
    const controller=new AbortController();
    const get=<T,>(url:string)=>json<T>(url,{signal:controller.signal});
    const fail=(error:Error)=>{if(!controller.signal.aborted)setMessage(error.message);};
    if(view==="Daily"){
      void get<{classic:Progress;pixel:Progress;endsAt:number}>(api+"/community?view=progress")
        .then(data=>{setProgress(data);setEndsAt(data.endsAt);}).catch(fail);
    }
    if(view==="Play"){
      void get<DailyState>(modeEndpoint).then(data=>{setGame(data);setEndsAt(data.endsAt);}).catch(fail);
      void get<Stats>(api+"/community?view=stats").then(setStats).catch(()=>{});
    }
    if(view==="Leaderboards")void get<Board>(api+"/community?view=board&mode="+modeKey(rank)).then(setBoard).catch(fail);
    if(view==="My Statistics")void get<Stats>(api+"/community?view=stats").then(setStats).catch(fail);
    if(view==="My OCs")void get<{entries:Entry[]}>(api+"/community?view=mine").then(data=>setMine(data.entries)).catch(fail);
    if(view==="Submit an OC")void get<{records:{clues:Entry["clues"]}[]}>(api+"/submit").then(data=>setRecords(data.records)).catch(fail);
    if(view==="OC Catalogue"&&detail)void get<{entry:Entry}>(api+"/community?id="+encodeURIComponent(detail)).then(data=>setSelected(data.entry)).catch(fail);
    if(view==="OC Catalogue"&&!detail)void get<Community>(api+"/community?"+catalogueParams).then(setCatalogue).catch(fail);
    return ()=>controller.abort();
  },[view,modeEndpoint,rank,catalogueParams,detail,revision]);

  function go(next:View) {
    setView(next);setSelected(undefined);setDetail(undefined);setQuery("");setField("");setFilter("");setPage(1);
    setHistory(undefined);setCelebrate(false);setEditing(undefined);setMessage("");setNotice("");
    heading.current?.focus();
    window.scrollTo({top:0,behavior:"instant"});
  }

  function play(next:Mode) {
    if(next!==mode||view!=="Play")setGame(undefined);
    go("Play");setMode(next);
  }

  async function guess(entry:Choice) {
    if(!game||game.answer||pending.current)return;
    pending.current=true;setBusy(true);setMessage("");
    try {
      const updated=await json<DailyState>(modeEndpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({date:game.date,id:entry.id})});
      setGame(updated);setQuery("");
      if(updated.answer){setCelebrate(true);setRevision(value=>value+1);}
    } catch (error){setMessage((error as Error).message);setRevision(value=>value+1);}
    finally {pending.current=false;setBusy(false);}
  }

  async function save(form:FormData) {
    setMessage("");
    if(editing)form.set("id",editing.id);
    try{
      const data=await json<{status?:string}>(api+(editing?"/community":"/submit"),{method:"POST",body:form});
      go("My OCs");setNotice(editing?(data.status==="pending"?"Replacement sent for review. Your approved portrait remains visible.":"Changes saved."):data.status==="pending"?"OC submitted for approval.":"OC added.");setRevision(value=>value+1);
    }catch(error){setMessage((error as Error).message);}
  }

  async function withdraw(entry:Entry) {
    if(!window.confirm(`Withdraw ${entry.name}?`)||pending.current)return;
    const form=new FormData();form.set("id",entry.id);form.set("intent","delete");
    pending.current=true;setBusy(true);
    try{await json(api+"/community",{method:"POST",body:form});setRevision(value=>value+1);setNotice("OC withdrawn.");}
    catch(error){setMessage((error as Error).message);}
    finally{pending.current=false;setBusy(false);}
  }

  const guesses=game?.attempts??[];
  const activeChoices=new Map(game?.choices.map(entry=>[entry.id,entry]));
  const classicPortrait=game?.answer ? activeChoices.get(game.answer.id) : undefined;
  const result:Result|undefined=game?.answer?{mode,daily:game.number,seconds:(game.elapsedMs??0)/1000,
    rows:guesses.map(guess=>mode==="Pixel"?[guess.correct?2:0]:(guess.cells??[]).map(cell=>matchTiles[cell.match]))}:undefined;
  const options=query.trim()?game?.choices.filter(entry=>find(entry,query)&&!guesses.some(row=>row.choice.id===entry.id)).slice(0,12)??[]:[];
  return <main className={`${s.page} v30-garticdle`} ref={heading} tabIndex={-1}>
    <div className={s.landscape} aria-hidden="true"><div className={s.sun}/><div className={s.clouds}><i/><i/><i/><i/></div></div>
    <div className={s.shell}>
      <nav className={s.nav} aria-label="Garticdle">{navigation.map(item=><button key={item} disabled={busy} className={item==="Submit an OC"?s.primary:undefined} aria-current={view===item?"page":undefined} onClick={()=>go(item)}>{item}</button>)}</nav>
      {message&&<p role="alert" className={s.paper}>{message}</p>}
      <div className={s.screen} key={view+(view==="Play"?mode:"")}>
        {view==="Daily"&&<>
          <header className={s.hero}><h1>Garticdle<span aria-hidden="true">☁</span></h1><p>Two daily puzzles from the OC community.</p><div className={s.clock}>Next Daily <strong>{clock}</strong></div></header>
          <div className={s.modes}>{modes.map(key=>{
            const current=progress[modeKey(key)];
            const action=current?.solved?"View Result":current?.attempts?"Resume":"Play";
            return <section key={key} className={s.mode} data-mode={key}><h2>{key} Daily</h2>
              <div className={s.modeArt} aria-hidden="true">{key==="Classic"?<span className={s.clues}><b>✦</b><b>☾</b><b>☁</b><b>♥</b><b>✿</b><b>✧</b></span>:<Image className={s.pixel} src="/v30/garticdle-pixel-emblem.png" alt="" width={320} height={320} unoptimized/>}</div>
              <p>{key==="Classic"?"Follow nine clues to find the mystery OC.":"Recognise an OC as the portrait comes into focus."}</p>
              <button className={`${s.primary} ${s.modeAction}`} aria-label={action+" "+key+" Daily"} onClick={()=>play(key)}>{action}</button></section>;
          })}</div>
        </>}
        {view==="Play"&&<section className={s.paper}>
          <header className={s.sectionHead}><h1>{mode} Daily</h1>{game&&<span>Daily #{game.number} · {guesses.length} guesses</span>}</header>
          {!game&&!message&&<p role="status">Loading today’s puzzle…</p>}
          {game?.paused&&<p>Today’s Daily is paused. Try again tomorrow.</p>}
          {game&&!game.paused&&(mode==="Pixel"?!game.hasImage:!game.choices.length)&&<p>No eligible OCs are available yet.</p>}
          {game&&mode==="Pixel"&&game.hasImage&&!game.answer&&<Pixel state={game}/>}
          {result&&game?.answer?<><div className={`${s.victory} ${celebrate?s.celebrate:""}`}>
            <span className={s.sparkles} aria-hidden="true">✦ ✧ ✦</span><h2>Daily Solved!</h2>
            {/* The answer is public once solved: use the resized, browser-cached portrait, not the 3000px pixel source. */}
            <Portrait oc={game.answer} image={mode==="Pixel" ? game.answer : classicPortrait??null}
              size={classicVictorySize((mode==="Pixel" ? game.answer : classicPortrait)?.crop)}/>
            <p>{result.rows.length} {result.rows.length===1?"guess":"guesses"}{game.elapsedMs!=null&&` · ${result.seconds.toFixed(1)} s`}</p>
            <button onClick={()=>play(mode==="Classic"?"Pixel":"Classic")}>Visit {mode==="Classic"?"Pixel":"Classic"} Daily</button>
            <div className={s.clock}>Next Daily <strong>{clock}</strong></div>
          </div>{stats&&game.elapsedMs!=null&&<ShareCard key={game.date+mode} result={result} player={{...stats.player,streak:stats.modes[modeKey(mode)].streak}}/>}</>:game&&!game.paused&&game.choices.length>0&&(mode==="Classic"||game.hasImage)&&<>
            <form className={s.search} onSubmit={event=>{event.preventDefault();if(options.length===1)void guess(options[0]);}}>
              <label>Guess an OC<input type="search" value={query} disabled={busy} onChange={event=>setQuery(event.target.value)} placeholder="Search OC name or creator"/></label>
              {query.trim()&&<div className={s.suggestions}>{options.map(entry=><button type="button" disabled={busy} key={entry.id} onClick={()=>void guess(entry)}>{entry.name} <small>by {entry.creator}</small></button>)}{!options.length&&<p>No available guesses match.</p>}</div>}
            </form>
            {mode==="Classic"?<><p>✓ Match · ◐ Partial · × Different · — Unknown</p>{guesses.length>0&&<div className={s.tableWrap} tabIndex={0} aria-label="Guess comparison"><table><thead><tr><th>OC</th>{fieldsWithCreator.map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>
              {[...guesses].reverse().map(guess=><tr key={guess.choice.id}><th scope="row"><span className={s.guessName}>
                <PortraitImage oc={activeChoices.get(guess.choice.id)} /><span>{guess.choice.name}</span>
              </span></th>{guess.cells.map((cell,index)=><td key={index} data-match={cell.match==="exact"} data-result={matchTiles[cell.match]} title={matchLabels[cell.match]}>{cell.values.join(", ")||"-"}</td>)}</tr>)}
            </tbody></table></div>}</>:<ol className={s.guesses}>{guesses.map(guess=><li key={guess.choice.id}>{guess.choice.name} · {guess.choice.creator} <strong>×</strong></li>)}</ol>}
            <details><summary>How to play</summary><p>{mode==="Classic"?"Compare each guess with the mystery OC. Matching clues bring you closer.":"Every incorrect guess reveals more of the mystery portrait."}</p></details>
          </>}
        </section>}
        {view==="Leaderboards"&&<section className={s.paper}><h1>Daily Leaderboards</h1><div className={s.tabs}>{modes.map(key=><button key={key} aria-pressed={rank===key} onClick={()=>{if(rank!==key){setBoard(undefined);setMessage("");setRank(key);}}}>{key} Daily</button>)}</div>
          {board?.previous&&<p>No ranked results yet today. Showing yesterday&apos;s final leaderboard.</p>}
          {board?.rows.length?<div className={s.tableWrap}><table><thead><tr><th>Rank</th><th>Player</th><th>Guesses</th><th>Time</th></tr></thead><tbody>{board.rows.map(row=><tr key={row.position}><td>{row.position}</td><th scope="row">{/* eslint-disable-next-line @next/next/no-img-element -- allowlisted Twitch avatar */}
            {row.avatar&&<img className={s.rankAvatar} alt="" src={row.avatar}/>} {row.name}{row.you?" (You)":""}</th><td>{row.attempts}</td><td>{(row.elapsedMs/1000).toFixed(1)} s</td></tr>)}</tbody></table></div>:board&&<p>No ranked results yet.</p>}
          {board?.personal&&<p>Your rank · #{board.personal.position}</p>}
        </section>}
        {view==="My Statistics"&&<section className={s.paper}><h1>My Statistics</h1>{stats&&<>
          <p>{stats.modes.classic.wins+stats.modes.pixel.wins} daily wins across both modes</p>
          <div className={s.stats}>{modes.map(key=>{const data=stats.modes[modeKey(key)];return <section key={key}><h2>{key}</h2><strong>{data.streak}-day streak</strong><p>{data.wins} wins{data.average!=null&&` · ${data.average.toFixed(1)} average guesses`}</p></section>;})}</div>
          <h2>Result history</h2><ul className={s.guesses}>{stats.history.map(entry=><li key={entry.mode+entry.daily}>{entry.mode} Daily #{entry.daily} · {entry.rows.length} guesses <button onClick={()=>setHistory(entry)}>View Result</button></li>)}</ul>
          {!stats.history.length&&<p>No completed Dailies yet.</p>}
          {history&&<div className={s.archive}><h3>{history.mode} Daily #{history.daily}</h3><p>Daily Solved! · {history.rows.length} guesses · {history.seconds.toFixed(1)} s</p><ResultGrid rows={history.rows}/><button onClick={()=>setHistory(undefined)}>Close result</button></div>}
        </>}</section>}
        {view==="OC Catalogue"&&<section className={s.paper}><h1>OC Catalogue</h1>
          {selected?<><button onClick={()=>{setSelected(undefined);setDetail(undefined);}}>All OCs</button><Portrait oc={selected}/><dl className={s.attributes}>{fieldKeys.map(key=><div key={key}><dt>{fields[key]}</dt><dd>{selected.clues[key]?.join(", ")||"Unknown"}</dd></div>)}</dl></>:<>
            <div className={s.filters}><label>Search<input type="search" value={query} onChange={event=>{setQuery(event.target.value);setPage(1);}} placeholder="OC or creator"/></label>
              <label>Attribute<select value={field} onChange={event=>{setField(event.target.value as Field|"");setFilter("");setPage(1);}}><option value="">All attributes</option>{fieldKeys.map(key=><option key={key} value={key}>{fields[key]}</option>)}</select></label>
              {field&&<label>Value<select value={filter} onChange={event=>{setFilter(event.target.value);setPage(1);}}><option value="">All values</option>{catalogue?.filters[field]?.map(value=><option key={value}>{value}</option>)}</select></label>}</div>
            {catalogue&&<p>{catalogue.matched} of {catalogue.total} active OCs</p>}
            <div className={s.gallery}>{catalogue?.entries.map(entry=><button key={entry.id} onClick={()=>setSelected(entry)}><Portrait oc={entry}/></button>)}</div>
            {catalogue?.matched===0&&<p>No OCs match your search.</p>}
            {catalogue&&catalogue.matched>24&&<div className={s.tabs}><button disabled={page<=1} onClick={()=>setPage(value=>value-1)}>Previous</button><button disabled={page*24>=catalogue.matched} onClick={()=>setPage(value=>value+1)}>Next</button></div>}
          </>}
        </section>}
        {view==="My OCs"&&<section className={s.paper}><h1>My OCs</h1><button className={s.primary} onClick={()=>go("Submit an OC")}>Submit an OC</button>
          <p role="status">{notice}</p><div className={s.gallery}>{mine?.map(entry=><article key={entry.id}><Portrait oc={entry}/><p>{entry.active?"Active":"Pending approval"}</p><button disabled={busy} onClick={()=>{go("Submit an OC");setEditing(entry);}}>Edit</button>{" "}<button disabled={busy} onClick={()=>void withdraw(entry)}>Withdraw</button></article>)}</div>
          {mine?.length===0&&<p>You have no OCs yet.</p>}
        </section>}
        {view==="Submit an OC"&&<section className={s.paper}><h1>{editing?"Edit OC":"Submit an OC"}</h1>
          <Workshop key={editing?.id??"new"} entry={editing?{name:editing.name,artist:editing.creator,art:editing.hasPortrait?picture(editing):"",crop:editing.crop,traits:fieldKeys.map(key=>editing.clues[key]?.join(", ")||"Unknown")}:undefined}
            records={records.map(item=>item.clues)} save={save} cancel={()=>go("My OCs")}/>
        </section>}
      </div>
    </div>
  </main>;
}

function PortraitImage({oc,source,size="thumb"}:{oc?:Choice;source?:string;size?:"thumb"|"portrait"}) {
  const [failedSource,setFailedSource]=useState<string>();
  const url=oc?.hasPortrait ? source??picture(oc,size) : undefined;
  if(!url||!oc?.crop||failedSource===url)return <span className={s.portraitPlaceholder} aria-hidden="true">☁</span>;
  return <span className={s.cropCircle}>
    {/* eslint-disable-next-line @next/next/no-img-element -- same-origin portrait and saved crop */}
    <img src={url} loading="lazy" decoding="async" alt="" style={cropImageStyle(oc.crop)} onError={()=>setFailedSource(url)}/>
  </span>;
}

function Portrait({oc,image,source,size="thumb"}:{oc:Choice;image?:Choice|null;source?:string;size?:"thumb"|"portrait"}) {
  const artwork=image===undefined?oc:image;
  return <figure className={s.portrait}>
    <PortraitImage oc={artwork??undefined} source={source} size={size}/>
    <figcaption><strong>{oc.name}</strong><small>Created by {oc.creator}</small></figcaption>
  </figure>;
}

const pixelSource=(state:DailyState)=>api+"/pixel/image?day="+state.date+"&revision="+state.attempts.length;

function Pixel({state}:{state:DailyState}) {
  // eslint-disable-next-line @next/next/no-img-element -- the endpoint serves only the player's authorized stage
  return <img className={s.pixel} src={pixelSource(state)} alt="Pixelated mystery portrait"/>;
}

function ResultGrid({rows}:{rows:number[][]}) {
  return <div className={s.resultGrid} aria-label="Spoiler-free guess results">{rows.map((row,index)=><div key={index}>{row.map((value,column)=><span key={column} data-result={value} aria-label={["Miss","Partial","Match","Unknown"][value]}/>)}</div>)}</div>;
}

function ShareCard({result,player}:{result:Result;player:CardPlayer}) {
  const [png,setPng]=useState<{blob:Blob;url:string}>();
  const [error,setError]=useState(false);
  const [notice,setNotice]=useState("");
  const {name,avatar,streak}=player;
  const stable=JSON.stringify(result);
  useEffect(()=>{
    let active=true;
    let url="";
    makeResultCard(JSON.parse(stable),{name,avatar,streak}).then(blob=>{
      if(active){url=URL.createObjectURL(blob);setPng({blob,url});setError(false);}
    }).catch(()=>{if(active)setError(true);});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[stable,name,avatar,streak]);
  return <section className={s.share}><h2>Share your result</h2><p>1080 × 1080 PNG · Spoiler-free</p>
    {error?<p role="alert">The result image could not be generated.</p>:!png&&<p role="status">Preparing your result image…</p>}
    {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG blob preview */}
    {png&&<img className={s.shareImage} src={png.url} alt="Garticdle result card preview"/>}
    <div className={`${s.tabs} ${s.shareActions}`}><button className={s.primary} disabled={!png} onClick={async()=>{
      if(!png)return;
      try{await navigator.clipboard.write([new ClipboardItem({"image/png":png.blob})]);setNotice("Image copied.");}
      catch{setNotice("Image copy is unavailable. Use Download Image.");}
    }}>Copy Image</button>{png?<a className={s.primary} href={png.url} download={`garticdle-${result.mode.toLowerCase()}-${result.daily}.png`}>Download Image</a>:<button disabled>Download Image</button>}</div>
    <p role="status">{notice}</p>
  </section>;
}

