"use client";
import { useState } from "react";
import { copyCommand, searchCommands, type CommandCatalog } from "@/lib/twitch-command-catalog";

export default function StreamCommands({catalog}:{catalog:CommandCatalog|null}) {
  const [category,setCategory]=useState("");
  const [query,setQuery]=useState("");
  const [copied,setCopied]=useState("");
  const matches=searchCommands(catalog?.commands??[],query,category);
  return <section className="stream-panel stream-commands-panel"><header><p className="stream-kicker">Twitch chat</p><h2>Chat Commands</h2><p>Check Twitch for current permissions and availability.</p></header>
    <div className="stream-toolbar"><nav aria-label="Command categories">{[{id:"",title:"All"},...(catalog?.categories??[])].map(c=><button type="button" key={c.id} className="stream-tab" aria-pressed={category===c.id} onClick={()=>setCategory(c.id)}>{c.title}</button>)}</nav>
    <label>Search commands<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    {!catalog?<p className="stream-empty">The command catalogue is temporarily unavailable.</p>:!matches.length?<p className="stream-empty">No commands match your search.</p>:catalog.categories.map(c=>{
      const commands=matches.filter(cmd=>cmd.categoryId===c.id);if(!commands.length)return null;
      return <div key={c.id}><h3 className="stream-command-group">{c.title}</h3><ul className="stream-command-list">{commands.map(cmd=><li key={cmd.id}><div><strong>{cmd.syntax}</strong><p>{cmd.description}</p><small>{[cmd.global?`${cmd.global}s global cooldown`:"",cmd.viewer?`${cmd.viewer}s viewer cooldown`:"",cmd.aliases.length?`Aliases: ${cmd.aliases.join(", ")}`:""].filter(Boolean).join(" · ")}</small></div><div className="stream-command-example"><code>{cmd.example}</code><button className="stream-tab" onClick={async()=>{try{await copyCommand(navigator.clipboard,cmd.example);setCopied(cmd.id);}catch{setCopied("error");}}}>{copied===cmd.id?"Copied":"Copy"}</button></div></li>)}</ul></div>;
    })}{copied==="error"&&<p role="status">Copy unavailable. Select the example to copy it.</p>}
  </section>;
}
