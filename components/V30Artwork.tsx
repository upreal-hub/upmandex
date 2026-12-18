import Image from "next/image";
import type {CSSProperties} from 'react';
import {emblemDesign,questDesign,legacyGlowDesign} from '@/lib/v30-artwork';

export function QuestEmblem({family,level=0}:{family:string;level?:number}){
 const {color,shape}=emblemDesign(family);
 return <span className="quest-emblem" aria-hidden="true" style={{'--emblem-ink':color} as CSSProperties}><svg viewBox="0 0 64 64"><path d="M9 49q0-7 7-8 1-6 8-6 4-7 12-3 7-1 10 7 10 0 10 9 0 7-8 7H17q-8 0-8-6Z" fill="#b7def8" opacity=".63"/><g stroke="#40527e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" dangerouslySetInnerHTML={{__html:shape}}/>{level>0&&<path fill="#fff1a7" d="m54 7 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>}{level>2&&<circle cx="10" cy="16" r="2" fill="#fff1a7"/>}</svg></span>;
}
export function WardrobeLock(){return <svg className="wardrobe-lock" viewBox="0 0 44 48" aria-hidden="true" focusable="false"><path className="wardrobe-lock-shackle" d="M12 22v-7a10 10 0 0 1 20 0v7"/><rect className="wardrobe-lock-glass" x="5" y="20" width="34" height="24" rx="8"/><path className="wardrobe-lock-key" d="M22 30v5"/></svg>}
export function QuestGlow({item}:{item:{id:string;name:string;color:string}}){const d=questDesign(item.id,item.color);return <span className="wardrobe-glow collectible-glow" data-family={d.effect} style={{'--wardrobe-glow':d.color} as CSSProperties} role="img" aria-label={item.name}><Image unoptimized src={d.source()} alt="" width={220} height={166}/></span>}
export function LegacyGlow({styleKey,label}:{styleKey:string|null;label:string}){const d=legacyGlowDesign(styleKey);return <span className="wardrobe-glow" data-effect={d.variant} style={{'--wardrobe-glow':d.color} as CSSProperties} role="img" aria-label={label}><i aria-hidden="true">{d.mark}</i></span>}
export function QuestTitle({item}:{item:{id:string;name:string}}){const d=questDesign(item.id);return <span className="wardrobe-title collectible-title" data-collection={d.effect} data-prestige={Math.min(4,d.level)}><i aria-hidden="true">{d.symbol}</i><strong>{item.name}</strong></span>}
export function QuestCapsule(){return <span className="archive-capsule" aria-hidden="true"><span className="pack-capsule"><span className="pack-shell pack-shell-top"/><span className="pack-shell pack-shell-bottom"/><i className="pack-seam"/><Image className="pack-cloud" src="/v30/two_month_cloud.webp" alt="" width={96} height={96}/><span className="pack-sparks">✧ · ✦</span></span></span>}
