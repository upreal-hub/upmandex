"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Crop, Entry } from "@/lib/garticdle-fields";
import Editor from "../Editor";
import Portrait from "../Portrait";
import styles from "../game.module.css";

type Status={admin:boolean;local:boolean;entries?:Entry[];reviews?:{ocId:string;revision:string;crop:Crop}[]};
const endpoint="/api/garticdle/admin";
const load=()=>fetch(endpoint,{cache:"no-store"}).then(r=>r.json() as Promise<Status>);

export default function Catalogue() {
  const [status,setStatus]=useState<Status>();
  const [query,setQuery]=useState("");
  const [editor,setEditor]=useState<Entry | "new" | undefined>(useSearchParams().get("add")==="1" ? "new" : undefined);
  const [message,setMessage]=useState("");
  useEffect(()=>{void load().then(setStatus,()=>setMessage("Could not load the catalogue."));},[]);
  const records=status?.entries??[];
  async function send(body: FormData | string) {
    setMessage("");
    try {
      const r=await fetch(endpoint,{method:"POST",body,headers:typeof body==="string"?{"Content-Type":"application/json"}:undefined});
      if(!r.ok){const e=await r.json();setMessage(e.error??"Request failed.");return false;}
      setStatus(await load());
      return true;
    } catch {setMessage("Could not save your changes.");return false;}
  }
  async function deleteOC(oc:Entry) {
    if(!window.confirm("Remove "+oc.name+" from the catalogue?"))return;
    const form=new FormData();
    form.set("intent","delete");
    form.set("id",oc.id);
    if(await send(form))setMessage("OC removed.");
  }
  async function review(ocId:string,revision:string,approve:boolean) {
    const form=new FormData();
    form.set("intent",approve?"approve-picture":"reject-picture");
    form.set("id",ocId);
    form.set("revision",revision);
    if(await send(form))setMessage(approve?"Illustration approved.":"Replacement declined. The existing portrait is unchanged.");
  }
  return <main className={styles.page}><div className={styles.shell}>
    <header className={styles.adminHeading}><Link href="/garticdle">← Garticdle</Link><h1>OC catalogue</h1></header>
    {!status&&!message&&<p>Loading catalogue…</p>}
    {status?.local&&!status.admin&&<form className={styles.panel} onSubmit={async e=>{
      e.preventDefault();
      const f=new FormData(e.currentTarget);
      await send(JSON.stringify({key:f.get("key")}));
    }}><label>Local administrator key <input name="key" type="password" required autoComplete="off"/></label><button className={styles.action}>Unlock catalogue</button></form>}
    {status&&!status.admin&&!status.local&&<p>Administrator access required.</p>}
    {status?.admin&&<>
      {editor ? <Editor key={editor==="new"?"new":editor.id} entry={editor==="new"?undefined:editor} records={records}
        cancel={()=>setEditor(undefined)} save={async form=>{if(await send(form)){setEditor(undefined);setMessage("OC saved.");}}}/>
      : <section className={styles.panel}>
        <div className={styles.adminToolbar}><label>Find an OC <input value={query} onChange={e=>setQuery(e.target.value)}/></label>
          <button type="button" className={styles.action} onClick={()=>setEditor("new")}>Add OC</button></div>
        {!!status.reviews?.length&&<section aria-label="Illustrations awaiting review">
          <h2>Illustrations awaiting review</h2>
          {status.reviews.map(item=><div key={item.revision} className={styles.adminRow}>
            <Portrait character={{id:item.ocId,name:"Proposed portrait",creator:"",hasPortrait:true,crop:item.crop}}
              source={endpoint+"?id="+encodeURIComponent(item.ocId)+"&review="+encodeURIComponent(item.revision)}/>
            <strong>{records.find(oc=>oc.id===item.ocId)?.name}</strong>
            <button type="button" onClick={()=>void review(item.ocId,item.revision,true)}>Approve illustration</button>
            <button type="button" onClick={()=>void review(item.ocId,item.revision,false)}>Decline replacement</button>
          </div>)}
        </section>}
        {!records.length&&<p>The V2 catalogue is empty. Add an OC to get started.</p>}
        {records.filter(oc=>(oc.name+" "+oc.creator).toLowerCase().includes(query.trim().toLowerCase())).map(oc=><div key={oc.id} className={styles.adminRow}>
          <Portrait character={oc}/><div><strong>{oc.name}</strong><small>by {oc.creator} · {oc.active?"Active":"Inactive · review before activating"}</small></div>
          <button type="button" onClick={()=>setEditor(oc)}>Edit</button>
          {status.local&&oc.active&&<Link href={"/garticdle/daily?practice="+encodeURIComponent(oc.id)}>Practice</Link>}
          <button type="button" onClick={()=>void deleteOC(oc)}>Delete</button>
        </div>)}
      </section>}
    </>}
    {message&&<p role="status">{message}</p>}
  </div></main>;
}
