"use client";
import { useEffect, useState } from "react";
import {QuestEmblem,QuestGlow,QuestTitle,QuestCapsule} from "@/components/V30Artwork";
import {romanLevel,questDesign} from "@/lib/v30-artwork";
import type { questJournal } from "@/lib/quest-journal";

type Journal = NonNullable<Awaited<ReturnType<typeof questJournal>>>;
function objective(metric:string,target:number){
 const rarity=/^(rarity|discover|repeat)-(common|rare|epic|mythic|legendary)$/.exec(metric);
 if(rarity){const name=rarity[2][0].toUpperCase()+rarity[2].slice(1);return rarity[1]==="rarity"?`Collect ${target}% of eligible ${name} Upmans.`:rarity[1]==="discover"?`Discover ${target} distinct ${name} Upmans through pulls.`:`Pull ${target} duplicate ${name} Upmans.`;}
 const map:Record<string,string>={collector:`Collect ${target}% of the eligible catalogue.`,explorer:`Complete ${target} Upman pulls.`,"lucky-one":"Pull a Legendary Upman.",duplicates:`Pull ${target} duplicates.`,creations:`Publish ${target} Upmans.`,submissions:`Submit ${target} Upmans.`,art:`Publish ${target} artworks.`,ocs:`Submit ${target} active Garticdle OCs.`,first:`Earn First! ${target} times.`,check:`Complete ${target} daily check-ins.`,chatter:`Send ${target} eligible Discord messages.`,regular:`Complete ${target} eligible chat days.`,voyager:`Spend ${target} eligible hours in voice.`,supporter:`React to ${target} eligible announcements.`,party:`Participate in ${target} recorded community events.`,connected:"Link your Discord account to UPMANDEX.","community-rewards":`Earn ${target} daily community rewards.`,events:`Participate in ${target} recorded Upman events.`,"event-collection":`Collect ${target} distinct event Upmans.`,breach:`Open ${target} Pull Capsules in Cloud Breach.`,classic:`Win ${target} Classic Daily games.`,pixel:`Win ${target} Pixel Daily games.`,"classic-streak":`Win Classic Daily on ${target} consecutive days.`,"pixel-streak":`Win Pixel Daily on ${target} consecutive days.`};
 return map[metric]??`Reach the configured target of ${target}.`;
}
export default function QuestJournal() {
  const [journal, setJournal] = useState<Journal | null>(null);
  const [status, setStatus] = useState("Loading your quests…");
  const [busy, setBusy] = useState(false);
  const [category,setCategory]=useState("Collection");
  const [familyId,setFamilyId]=useState("");
  const [levelId,setLevelId]=useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/quest-journal", { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (response.ok) setJournal(data);
      setStatus(response.ok ? "" : data.error);
    }).catch(() => { if (!controller.signal.aborted) setStatus("Quest Journal is temporarily unavailable."); });
    return () => controller.abort();
  }, []);
  async function claim(levelId?: string) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/quest-journal", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(levelId ? { action: "claim", levelId } : { action: "claim-all" }),
      });
      const data = await response.json();
      if (response.ok) {setJournal(data);window.dispatchEvent(new Event('upmandex:quest-claimed'));}
      setStatus(response.ok ? "Quest Journal updated." : data.error);
    } catch { setStatus("The claim could not be confirmed. You can try again."); }
    finally { setBusy(false); }
  }
  const categories=journal?[...new Set(journal.families.map(family=>family.category)),"Legacy"]:[];
  const families=journal?.families.filter(family=>family.category===category)??[];
  const family=families.find(item=>item.key===familyId)??families[0];
  const level=family?.levels.find(item=>item.id===levelId)??family?.levels.find(item=>item.state==="Claimable")??
    family?.levels.find(item=>item.state==="Locked")??family?.levels.at(-1);
  const old=journal?.legacy.filter(item=>item.retired)??[];
  return <>
    <p role="status">{status}</p>
    {journal && <>
      <header className="head">
        <p>{journal.summary.reached} / {journal.summary.total} levels reached · {journal.summary.balance} Pull Capsules</p>
        <button className="v30-button v30-primary" disabled={busy || !journal.summary.claimable}
          onClick={() => void claim()}>Claim All ({journal.summary.claimable})</button>
      </header>
      <nav className="quest-families" aria-label="Quest categories">
        {categories.map(item=><button className="quest-family" key={item} aria-pressed={category===item} onClick={()=>{
          setCategory(item);setFamilyId("");setLevelId("");
        }}><QuestEmblem family={item}/>{item}</button>)}
      </nav>
      {category==="Legacy"?<section className="quest-detail"><h2>Legacy achievements</h2>
        {old.length?old.map(item=><p key={item.key}>{item.name}</p>):<p>No historical unlocks in this category.</p>}
      </section>:family&&level&&<div className="quest-journal">
        <aside className="quest-nav" aria-label={category+" families"}><h3>{category}</h3><div className="quest-list">
          {families.map(item=>{const active=item.levels.filter(l=>!l.historicalOnly);const next=active.find(l=>l.state!=="Claimed")??active.at(-1);return <button key={item.key} className="quest-entry" aria-pressed={family.key===item.key}
            onClick={()=>{setFamilyId(item.key);setLevelId("");}}><QuestEmblem family={item.metric} level={item.levels.filter(l=>l.state!=="Locked").length}/><span>{item.name}<small>{item.max?"MAX":`Level ${next?romanLevel(item.levels.indexOf(next)+1):"I"}`}</small>{next&&item.current!==null&&<progress value={Math.min(item.current,next.target)} max={next.target} aria-label={`${item.name} progress`}/>}</span></button>})}
          </div>
        </aside>
        <section className="quest-detail" style={{"--quest-accent":questDesign(level.id).color} as React.CSSProperties}>
          <header className="quest-heading"><QuestEmblem family={family.metric} level={family.levels.indexOf(level)}/><div><span className="quest-level">{level.historicalOnly?"Historical level":`Level ${romanLevel(family.levels.indexOf(level)+1)}`}</span><h3>{family.name}</h3><strong>{level.historicalOnly?level.state:family.max?"MAX":level.state}</strong></div></header>
          <div className="quest-objective"><strong>{objective(family.metric,level.target)}</strong><span>{family.current === null?"Progress unavailable":`${family.current} / ${level.target}`}</span>
          {family.current!==null&&<progress className="v30-progress" aria-label={family.name} value={Math.min(family.current,level.target)} max={level.target}/>}</div>
          <nav className="quest-tiers" aria-label="Quest levels">
            {family.levels.map((item,index)=><button key={item.id} className="quest-tier" aria-pressed={level.id===item.id}
              onClick={()=>setLevelId(item.id)}><strong>{item.historicalOnly?"Legacy":romanLevel(index+1)}</strong><small>{item.state} · {item.target}</small></button>)}
          </nav>
          <h4>Level rewards</h4>
          <div className="quest-rewards">
            <div className="quest-reward"><QuestCapsule/><strong>{level.awardedCapsules??level.reward.capsules}</strong><p>Pull Capsules</p></div>
            <div className="quest-reward"><span className="quest-background" style={{background:level.reward.background.gradient}} /><p>{level.reward.background.name}</p></div>
            <div className="quest-reward"><QuestGlow item={level.reward.glow}/><p>{level.reward.glow.name}</p></div>
            <div className="quest-reward"><QuestTitle item={level.reward.title}/><p>Title</p></div>
          </div>
          {level.state==="Claimable"&&<button className="v30-button v30-primary" disabled={busy}
            onClick={()=>void claim(level.id)}>Claim Rewards</button>}
        </section>
      </div>}
    </>}
  </>;
}
