import Link from "next/link";
import Workspace from "./Workspace";
import Artwork from "./Artwork";
const labels:Record<string,string>={dashboard:"Dashboard",health:"System Health",logs:"Activity Logs",artwork:"Upman Artwork",cosmetics:"Cosmetics",homepage:"Homepage",members:"Members",discord:"Discord",announcements:"Announcements",events:"Events",capsules:"Pull Capsules",breach:"Cloud Breach",quests:"Quest Journal","quest-families":"Quest Families",rewards:"Reward Rules",settings:"Settings"};
export default async function AdminWorkspace({searchParams}:{searchParams:Promise<{section?:string}>}) {
 const requested=(await searchParams).section??"dashboard";
 const active=Object.hasOwn(labels,requested)?requested:"dashboard";
 return <><header className="admin-heading"><p>UPMANDEX ADMIN</p><h1>{labels[active]}</h1><span>Manage Cloud World.</span></header>
  {active==="quests"&&<Link className="button" href="/admin/workspace?section=quest-families">Manage families</Link>}
  {active==="capsules"&&<Link className="button" href="/admin/workspace?section=rewards">Reward rules</Link>}
  {active==="artwork"?<Artwork/>:<Workspace key={active} section={active}/>}
 </>;
}
