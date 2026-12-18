"use client";
import { useState } from "react";
import Image from "next/image";
import { upmanDisplayImage } from "@/lib/upman-display-image";
import Link from "next/link";
import { CapsuleArtwork } from "@/components/UpmandexGallery";

type Pull = { result: string; upman: { name: string; rarity: string; slug: string; image: string } | null };
type Pending = { count: 1 | 10; operationId: string };

export default function BreachControls({ initialStatus, initialBalance, personId }: {
  initialStatus: string; initialBalance: number; personId:string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [balance, setBalance] = useState(initialBalance);
  const [message, setMessage] = useState("");
  const [pulls, setPulls] = useState<Pull[]>([]);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>();

  const storageKey="v30-breach-pending:"+personId;
  function recover() {
    try {
      const item=JSON.parse(sessionStorage.getItem(storageKey)??"null");
      if ((item?.count===1||item?.count===10)&&typeof item.operationId==="string"&&/^[a-f0-9-]{36}$/.test(item.operationId))
        return item as Pending;
    } catch { /* Storage is optional. */ }
  }
  function store(operation?:Pending){
    try{
      if(operation)sessionStorage.setItem(storageKey,JSON.stringify(operation));
      else sessionStorage.removeItem(storageKey);
    }catch{ /* Same-page retries still use React state. */ }
  }

  async function submit(count?: 1 | 10) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (!count) {
        const response = await fetch("/api/cloud-breach", { cache: "no-store" });
        if (!response.ok) throw new Error();
        const result = await response.json();
        setStatus(result.status);
        setBalance(result.available);
        return;
      }
      const recovered = pending ?? recover();
      if (recovered && recovered.count !== count) {
        setPending(recovered);
        setMessage("A previous opening is awaiting confirmation. Retry it to recover the result.");
        return;
      }
      const operation = recovered ?? { count, operationId: crypto.randomUUID() };
      setPending(operation); store(operation);
      const response = await fetch("/api/cloud-breach", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(operation) });
      const result = await response.json();
      if (result.status === "resolved") {
        setPulls(result.pulls);
        setBalance(result.available);
        setPending(undefined); store();
        return;
      }
      if (result.status === "unavailable") throw new Error();
      setPending(undefined); store();
      if (result.status === "closed") setStatus("closed");
      setMessage(result.status === "balance-limit" ? "You do not have enough Pull Capsules." :
        result.status === "closed" ? "Cloud Breach is closed." : "This opening could not be completed.");
    } catch {
      setMessage("Cloud Breach is temporarily unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="breach-world" data-open={status==="open"}>
    <header className="breach-heading"><span className="breach-state">{status==="open"?"Breach Open":status==="closed"?"Breach Closed":"Breach Unavailable"}</span><h1>Cloud Breach</h1><p>Open your Pull Capsules and discover new Upmans while Upreal is live!</p></header>
    <section className="breach-opening" aria-label="Pull Capsule reserve">
      <div className="breach-stage" data-opening={busy}><CapsuleArtwork/></div>
      <div className="pull-reserve"><strong>{balance}</strong><span>Pulls available</span></div>
      {status!=="open"?<div className="breach-notice"><strong>{status==="closed"?"The Cloud Breach is closed.":"The Cloud Breach is temporarily unavailable."}</strong><p>Your Pull Capsules are safe. Come back when Upreal goes live to open them!</p></div>:!balance&&<p className="breach-notice">Your reserve is empty. Earn more Pull Capsules to open another.</p>}
      <div className="breach-actions">
        {pending?<button className="anniversary-action pull-action" disabled={busy} onClick={()=>void submit(pending.count)}>Retry opening ×{pending.count}</button>:([1,10] as const).map(count=><button key={count} className="anniversary-action pull-action" disabled={busy||status!=="open"||balance<count} onClick={()=>void submit(count)}>Open ×{count}</button>)}
      </div>
      {status!=="open"&&<p className="pull-stream-lock">Only during streams</p>}
      <p className="breach-status" role="status">{message||"Unused pulls stay in your reserve."}</p>
      <button className="button wardrobe-secondary" disabled={busy} onClick={()=>void submit()}>Refresh status</button>
    </section>
    {pulls.length>0&&<section className="breach-results"><h2>Your discoveries</h2><div className="breach-result-grid">{pulls.map((pull,index)=><article className={`breach-result tier-${pull.upman?.rarity.toLowerCase()??"common"}`} key={index}>{pull.upman&&<Link href={`/upmans/${pull.upman.slug}`}><Image src={upmanDisplayImage(pull.upman.image)} alt="" width={512} height={512}/><strong>{pull.upman.name}</strong></Link>}<span>{pull.result==="NEW"?"New":"Duplicate"}</span></article>)}</div></section>}
    <section className="breach-guide" aria-label="How Cloud Breaches work"><ol>{[["☁","Earn Pull Capsules","Earn capsules through community activities and rewards."],["✦","Wait for a Cloud Breach","Cloud Breaches open when Upreal goes live."],["✧","Discover new Upmans","Use your available pulls to expand your collection."]].map(([glyph,title,copy])=><li key={title}><span className="quest-emblem">{glyph}</span><h2>{title}</h2><p>{copy}</p></li>)}</ol><Link href="/quest-journal" className="button anniversary-action">How to earn Pull Capsules?</Link></section>
  </div>;
}
