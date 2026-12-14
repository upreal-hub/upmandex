"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { NotificationItem } from "@/lib/notifications";

const labels: Record<string,{title:string;href:string}> = {
  quest:{title:"Quest reward available",href:"/quest-journal"},achievement:{title:"Achievement unlocked",href:"/profile"},
  creation:{title:"Submission reviewed",href:"/profile?view=creations"},cosmetic:{title:"Quest cosmetics unlocked",href:"/profile?view=customize"},
  community:{title:"Community reward earned",href:"/quest-journal"},breach:{title:"Cloud Breach opening",href:"/cloud-breach"},
  capsules:{title:"Pull Capsule balance updated",href:"/cloud-breach"},
};

export default function Notifications({onClose,onCountChange}:{onClose:()=>void;onCountChange?:(count:number)=>void}) {
  const panel=useRef<HTMLDialogElement>(null);
  const [items,setItems]=useState<NotificationItem[]>([]);
  const [status,setStatus]=useState("Loading notifications…");
  const [busy,setBusy]=useState(false);
  const [filter,setFilter]=useState("all");
  useEffect(()=>{
    panel.current?.showModal();
    const controller=new AbortController();
    fetch("/api/notifications",{signal:controller.signal}).then(async res=>{
      if(!res.ok)throw Error();
      const data=await res.json();
      setItems(data.items);onCountChange?.(data.items.filter((item:NotificationItem)=>item.unread).length);setStatus("");
    }).catch(()=>{if(!controller.signal.aborted)setStatus("Notifications are unavailable.");});
    return ()=>controller.abort();
  },[onCountChange]);
  async function mark(ids:string[]|"all"){
    if(busy)return;
    setBusy(true);
    try{
      const res=await fetch("/api/notifications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ids})});
      if(!res.ok)throw Error();
      const data=await res.json();setItems(data.items);onCountChange?.(data.items.filter((item:NotificationItem)=>item.unread).length);setStatus("");
    }catch{setStatus("Could not save your read status.");}
    finally{setBusy(false);}
  }
  const visible=items.filter(item=>filter==="all"||item.unread);
  const count=items.filter(item=>item.unread).length;
  const period=(date:Date)=>{const today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);return date.toDateString()===today.toDateString()?"Today":date.toDateString()===yesterday.toDateString()?"Yesterday":"Earlier";};
  const icons:Record<string,[string,string]>={quest:["✶","#edbf64"],achievement:["✦","#a494ec"],creation:["✎","#efa2c4"],cosmetic:["✧","#75c9e8"],community:["☁","#84cfbc"],breach:["ϟ","#bd9cf8"],capsules:["✶","#edbf64"]};
  return <dialog ref={panel} className="v30-reference v30-dialog notice-dialog" onClose={onClose} aria-labelledby="notifications-title">
    <header className="modal-head"><h2 id="notifications-title">Notifications</h2><form method="dialog"><button className="quiet">Close</button></form></header>
    <div className="notice-body"><p role="status">{status}</p>
      <div className="notice-toolbar"><strong className="notice-count" aria-live="polite">{count} unread</strong><div className="notice-filters" role="group" aria-label="Notification filter">{["all","unread"].map(key=><button key={key} className="notice-filter" aria-pressed={key===filter} onClick={()=>setFilter(key)}>{key==="all"?"All":"Unread"}</button>)}</div><button className="notice-mark" disabled={busy||!count} onClick={()=>void mark("all")}>Mark all as read</button></div>
      <div className="notice-scroll" tabIndex={0} aria-label="Notification history">{["Today","Yesterday","Earlier"].map(group=>{
       const rows=visible.filter(item=>period(new Date(item.at))===group);return rows.length>0&&<section key={group}><h3 className="notice-period">{group}</h3><ul className="notice-rows">{rows.map(item=>{
        const info=labels[item.kind]??{title:"UPMANDEX update",href:"/profile"};const [glyph,color]=icons[item.kind]??["✦","#a494ec"];
        return <li key={item.id} className="notice-row" data-unread={item.unread}><span className="notice-icon" style={{backgroundColor:color}} aria-hidden="true">{glyph}</span><div className="notice-copy"><strong>{info.title}</strong>{item.quantity!==null&&<p>{item.quantity>0?"+":""}{item.quantity} Pull Capsules</p>}<time dateTime={new Date(item.at).toISOString()}>{new Date(item.at).toLocaleDateString("en",{month:"short",day:"numeric"})}</time></div><div className="notice-actions">{item.unread&&<button className="notice-read" disabled={busy} aria-label={`Mark ${info.title} as read`} onClick={()=>void mark([item.id])}>●</button>}<Link className="button notice-cta" href={info.href} onClick={onClose}>View</Link></div></li>;
       })}</ul></section>;
      })}{!visible.length&&!status&&<p className="notice-empty">✧ You’re all caught up!</p>}</div>
    </div>
  </dialog>;
}
