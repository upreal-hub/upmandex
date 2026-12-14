"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {useState} from "react";

const groups=[
 ["Overview",[["Dashboard","/admin"],["System Health","/admin/workspace?section=health"],["Activity Logs","/admin/workspace?section=logs"]]],
 ["Content",[["Upmans","/admin/upmans"],["Submissions","/admin/upman-submissions"],["Garticdle","/garticdle/admin"],["Cosmetics","/admin/profile-cosmetics"],["Homepage","/admin/workspace?section=homepage"]]],
 ["Community",[["Members","/admin/people"],["Discord","/admin/workspace?section=discord"],["Announcements","/admin/workspace?section=announcements"],["Events","/admin/workspace?section=events"]]],
 ["Rewards",[["Pull Capsules","/admin/workspace?section=capsules"],["Cloud Breach","/admin/workspace?section=breach"],["Quest Journal","/admin/workspace?section=quests"]]],
 ["Configuration",[["Stream","/admin/twitch-commands"],["Settings","/admin/workspace?section=settings"]]],
] as const;
export default function AdminNavigation({query=""}:{query?:string}) {
 const pathname=usePathname(),params=useSearchParams();
 const section=params.get("section")??"dashboard";
 return <nav aria-label="Administration sections">{groups.map(([label,items])=>{
 const rows=items.filter(([name])=>name.toLowerCase().includes(query.toLowerCase()));
 if(!rows.length)return null;
 return <section key={label}><h2>{label}</h2>{rows.map(([name,href])=>{
  const [path,search]=href.split("?");const active=pathname===path&&(!search||search==="section="+section);
  return <Link className="admin-nav-link" key={name} href={href} aria-current={active?"page":undefined}>{name}</Link>;
 })}</section>;
 })}</nav>;
}
export function AdminFrame({children,twitchLogin}:{children:React.ReactNode;twitchLogin:string}) {
 const [query,setQuery]=useState("");
 return <div className="v30-reference v30-admin-shell"><div className="admin-shell">
  <aside className="admin-sidebar"><strong>Cloud World Admin</strong><AdminNavigation query={query}/><details className="admin-legacy"><summary>More tools</summary><Link href="/admin/upmans/new">Add an Upman</Link><Link href="/admin/upmans/relationships">Relationships</Link><Link href="/admin/viewers">Viewers</Link><Link href="/admin/activity">Activity</Link><Link href="/admin/gartic-feud">Gartic Feud</Link></details></aside>
  <div className="admin-workspace"><header className="admin-top"><label>Search administration<input type="search" placeholder="Find a section" value={query} onChange={e=>setQuery(e.target.value)}/></label><small>Administrator · {twitchLogin}</small><Link href="/">Back to UPMANDEX</Link></header><div>{children}</div></div>
 </div></div>;
}
