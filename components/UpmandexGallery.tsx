"use client";

import { upmanDisplayImage } from "@/lib/upman-display-image";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { UP_MAN_RARITIES, type UpmanRarity } from "@/lib/upman-rarity";
import QuestJournalDialog from "./QuestJournalDialog";

type Identity = { name: string; avatar: string | null; href: string | null };
export type UpmandexEntry = {
  slug: string; name: string; image: string; rarity: UpmanRarity;
  creator: string; creatorTwitch: string | null; creatorAvatar: string | null;
  creatorHref: string | null; represented: Identity | null; owned: boolean;
};
type Props = {
  upmans: UpmandexEntry[];
  collection: { ownedCount: number; totalCount: number } | null;
  balance: number | null;
  breach: string;
};

const rarities = ["All", ...UP_MAN_RARITIES] as const;
const scopes = ["All Upmans", "Collected", "Missing"] as const;

export function CapsuleArtwork() {
  return <div className="pack-capsule" aria-hidden="true">
    <div className="pack-shell pack-shell-top" /><div className="pack-shell pack-shell-bottom" />
    <i className="pack-seam" /><Image className="pack-cloud" src="/v30/two_month_cloud.webp" alt="" width={96} height={96} />
    <span className="pack-sparks">✧ · ✦</span>
    <div className="pack-burst"><Image src="/v30/cloud1.webp" className="sky-art" alt="" width={160} height={160} /><Image src="/v30/cloud4.webp" className="sky-art" alt="" width={160} height={160} /><span>✦ · ✧ · ✦</span></div>
  </div>;
}
function Credit({identity}: {identity: Identity}) {
  const content = <>{identity.avatar && <Image unoptimized className="dex-avatar" src={identity.avatar} alt="" width={24} height={24} />} {identity.name}</>;
  return identity.href ? <Link className="archive-credit" href={identity.href}>{content}</Link> : <span className="archive-credit">{content}</span>;
}

export default function UpmandexGallery({ upmans, collection, balance, breach }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<UpmanRarity[]>([]);
  const [scope, setScope] = useState<(typeof scopes)[number]>("All Upmans");
  const [stats, setStats] = useState(false);
  const counts = useMemo(() => Object.fromEntries(rarities.map(r => [r, r === "All" ? upmans.length : upmans.filter(u => u.rarity === r).length])), [upmans]);
  const filtered = useMemo(() => upmans.filter(u => {
    const matches = [u.name,u.slug,u.creator,u.creatorTwitch ?? ""].some(v=>v.toLowerCase().includes(query.trim().toLowerCase()));
    return matches && (!selected.length || selected.includes(u.rarity)) &&
      (scope === "All Upmans" || (scope === "Collected" ? u.owned : !u.owned));
  }), [upmans, query, selected, scope]);
  const tools = [["Statistics","◈",""],["Leaderboards","♛","/community/leaderboards"],["Achievements","✪","/quest-journal"],["Pull Chances","✧","/guides/collect#rarities"],["Top Creators","✎","/community/creators"],["Cloud Members","☁","/community/members"],["How to Collect","?","/guides/collect"]];
  return <div className="dex-archives">
    <header className="dex-v10-hero">
      <Image src="/v30/cloud1.webp" className="sky-art dex-hero-cloud" alt="" width={375} height={375} priority />
      <div><h1>THE UPMANDEX</h1><p className="dex-tagline">Cloud World Archives</p><p>Every Upman has a story. Discover the little inhabitants of Cloud World and the artists behind them.</p></div><i aria-hidden="true">✦ · ✧</i>
    </header>
    <h2 className="archive-zone-title">Personal Progress</h2>
    <section className="archive-overview" aria-label="Collection and Pull Capsules">
      <Link href="/my-collection" className="archive-panel"><Image src="/v30/upmandex-crest.webp" alt="" width={112} height={112} /><div><h2>My Collection</h2>
        {collection ? <><p><strong>{collection.ownedCount}</strong> / {collection.totalCount} Upmans · {collection.totalCount ? Math.round(collection.ownedCount/collection.totalCount*100) : 0}%</p><progress value={collection.ownedCount} max={Math.max(1,collection.totalCount)} aria-label="My Collection" /></> : <p>Connect with Twitch to see your collection.</p>}
      </div></Link>
      <Link className="archive-panel archive-packs" href="/cloud-breach"><div className="archive-capsule"><CapsuleArtwork /></div><div><h2>Pull Capsules</h2>
        {balance === null ? <p>Sign in to see your reserve.</p> : <p><strong>{balance}</strong> available</p>}
        <span>Cloud Breach {breach === "open" ? "Open" : breach === "closed" ? "Closed" : "Unavailable"} · Visit</span>
      </div></Link>
    </section>
    <h2 className="archive-zone-title">Explore your Cloud World</h2>
    <nav className="archive-tools" aria-label="Dex tools">{tools.map(([label,glyph,href])=>href=== "/quest-journal" ? <QuestJournalDialog key={label} className="archive-tool"><span aria-hidden="true">{glyph}</span>{label}</QuestJournalDialog> : href ? <Link className="archive-tool" key={label} href={href}><span aria-hidden="true">{glyph}</span>{label}</Link> : <button type="button" className="archive-tool" key={label} onClick={()=>setStats(true)}><span aria-hidden="true">{glyph}</span>{label}</button>)}</nav>
    <h2 className="archive-zone-title">Catalogue</h2>
    <section className="archive-filters dex-catalogue" aria-label="Catalogue filters">
      <div className="dex-command-row"><div className="dex-segment" aria-label="Collection filters">
        {scopes.map(s=><button key={s} type="button" disabled={!collection&&s!=="All Upmans"} aria-pressed={scope===s} onClick={()=>setScope(s)}>{s}</button>)}
      </div>
      <label className="archive-search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search the Dex" placeholder="Search Upmans or creators" value={query} onChange={e=>setQuery(e.target.value)} /><button className="archive-search-clear" type="button" onClick={()=>setQuery("")}>Clear</button></label>
      <Link className="button dex-submit-v10" href="/submit-upman">Submit an Upman</Link></div>
      <div className="dex-rarity-clouds" aria-label="Rarity filters">{rarities.map(r=>{
        const active = r==="All" ? !selected.length : selected.includes(r);
        return <button key={r} type="button" className={`filter tier-${r.toLowerCase()}${active?" selected":""}`} aria-pressed={active} onClick={()=>setSelected(old=>r==="All"?[]:old.includes(r)?old.filter(t=>t!==r):[...old,r])}>{r} <small>{counts[r]}</small></button>;
      })}</div>
    </section>
    <section className="dex-catalogue v4-catalogue dex-v10-catalogue" aria-label="Upman catalogue">
      <p id="count" aria-live="polite">{filtered.length} of {upmans.length} Upmans</p>
      <div className="dex-gallery">{filtered.map(u=><article key={u.slug} className={`entry dex-horizontal tier-${u.rarity.toLowerCase()}`} data-owned={collection?String(u.owned):"guest"}>
        <div className="artwork"><Link className="archive-art-link" href={`/upmans/${u.slug}`}><Image src={upmanDisplayImage(u.image)} alt={u.name} width={512} height={512} sizes="(max-width:530px) 40vw, 170px" /></Link></div>
        <div className="dex-horizontal-info"><div className="dex-card-flags"><span className="rarity">{u.rarity}</span>{collection&&<span className={`dex-ownership ${u.owned?"owned-v10":""}`}>{u.owned?"✓ Collected":"Missing"}</span>}</div>
          <h2><Link href={`/upmans/${u.slug}`}>{u.name}</Link></h2>
          <div className="dex-card-meta"><span>Created by</span><Credit identity={{name:u.creator, avatar:u.creatorAvatar, href:u.creatorHref}} /></div>
          {u.represented&&<div className="dex-card-meta"><span>Represented by</span><Credit identity={u.represented} /></div>}
        </div>
      </article>)}
      {!filtered.length&&<div className="dex-empty"><p>No Upmans match your filters.</p><button onClick={()=>{setQuery("");setSelected([]);setScope("All Upmans");}}>Clear filters</button></div>}</div>
    </section>
    {stats&&<div className="archive-dialog-backdrop" onClick={()=>setStats(false)}><section className="archive-dialog" role="dialog" aria-modal="true" aria-label="Statistics" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape")setStats(false);}}>
      <div className="modal-head"><h2>Statistics</h2><button onClick={()=>setStats(false)}>Close</button></div>
      <div className="dex-dialog-content"><div className="dex-stat-counters"><p><strong>{upmans.length}</strong> Upmans</p><p><strong>{collection?.ownedCount??"—"}</strong> Collected</p><p><strong>{collection?upmans.length-collection.ownedCount:"—"}</strong> Missing</p></div>
      {UP_MAN_RARITIES.map(r=><div className={`dex-progress-row tier-${r.toLowerCase()}`} key={r}><span>{r}</span><strong>{collection?upmans.filter(u=>u.rarity===r&&u.owned).length+" / ":""}{counts[r]}</strong><progress max={Math.max(1,counts[r])} value={collection?upmans.filter(u=>u.rarity===r&&u.owned).length:counts[r]} /></div>)}</div>
    </section></div>}
  </div>;
}

