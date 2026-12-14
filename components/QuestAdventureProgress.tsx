"use client";
import {useEffect,useState} from 'react';
import type {questJournal} from '@/lib/quest-journal';
type Journal=NonNullable<Awaited<ReturnType<typeof questJournal>>>;
export default function QuestAdventureProgress(){
 const [data,setData]=useState<Journal|null>(null);
 useEffect(()=>{const c=new AbortController();const load=()=>fetch('/api/quest-journal',{signal:c.signal,cache:'no-store'}).then(async r=>{if(r.ok)setData(await r.json())}).catch(()=>{});void load();window.addEventListener('upmandex:quest-claimed',load);return()=>{c.abort();window.removeEventListener('upmandex:quest-claimed',load)}},[]);
 const explorer=data?.families.find(f=>f.key==='explorer');const next=explorer?.levels.find(l=>l.state==='Locked');
 return <>{data&&data.summary.claimable>0?<p className="wardrobe-reward-count">{data.summary.claimable} levels to claim · {data.summary.claimable*4} rewards</p>:<p>Follow your quests to discover new cosmetics.</p>}{explorer&&<><span>Cloud Explorer · {explorer.current===null?'Progress unavailable':next?`${explorer.current} / ${next.target}`:'Max level'}</span>{explorer.current!==null&&next&&<progress max={next.target} value={Math.min(next.target,explorer.current)} aria-label="Cloud Explorer"/>}</>}</>;
}
