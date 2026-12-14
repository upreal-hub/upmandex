import { cosmeticWorlds19, cosmeticGlow19, cosmeticSymbols19, questFamilyIcons, questArt, questRarityConcepts, questIconShapes } from './v30-art.mjs';

const aliases:Record<string,string>={"lucky-one":"collector",submissions:"creations",art:"creations",ocs:"creations",chatter:"activities",regular:"activities",voyager:"activities",supporter:"activities",party:"activities",connected:"activities","community-rewards":"activities",events:"event","event-collection":"event","classic-streak":"classic","pixel-streak":"pixel"};
const rarityKey=(family:string)=>/^(rarity|discover|repeat)-(common|rare|epic|mythic|legendary)$/.exec(family);
const capitalize=(s:string)=>s[0].toUpperCase()+s.slice(1);
export function questDesign(id:string,color?:string){
 const [,familyPart,levelPart]=/^quest-(?:background|glow|title):(.+):(\d+)$/.exec(id)??[];
 const family=familyPart??id.split(':')[0],level=Math.min(9,Math.max(0,Number(levelPart??id.split(':')[1]??1)-1||0));
 const rarity=rarityKey(family),world=cosmeticWorlds19[rarity?capitalize(rarity[2]):aliases[family]??family]??cosmeticWorlds19.collector;
 const effect=rarity?.[1]==='repeat'?'echo':world[2];
 const hue=color&&color.toLowerCase()!=='#8ddcff'&&/^#[\da-f]{6}$/i.test(color)?color:world[1];
 return {effect,level,color:hue,symbol:cosmeticSymbols19[effect],source:()=>cosmeticGlow19(effect,level,hue)};
}
export function emblemDesign(key:string){
 const family=questFamilyIcons[key]??aliases[key]??key;
 const rarity=rarityKey(family),shape=rarity?rarity[1]==='rarity'?'collector':rarity[1]:family;
 return {shape:questIconShapes[shape]??questIconShapes.collector,color:rarity?questRarityConcepts[capitalize(rarity[2])]?.[4]??'#9edbfa':questArt[family]?.[1]??'#9edbfa'};
}
export function romanLevel(level:number){let result='';for(const [n,glyph] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']] as const)while(level>=n){result+=glyph;level-=n;}return result;}
export function legacyGlowDesign(key:string|null){
 const palette:Record<string,string>={"accent-cyan":"#28a9d5","accent-electric-blue":"#218ee5","accent-white-gold":"#ffe9a2","accent-legendary-gold":"#ffe9a2","accent-common-green":"#4eaa68","accent-rare-blue":"#397ed0","accent-paint-blue":"#397ed0","accent-epic-purple":"#8265c7","accent-mythic-red":"#c5565e","accent-blue-violet":"#6e72d4","accent-bright-cyan":"#29bed4","accent-pink":"#c45b95"};
 return {color:key?palette[key]??'#28a9d5':'transparent',variant:!key?-1:key==='accent-epic-purple'?1:0,mark:!key?'◌':key==='accent-epic-purple'?'✧':''};
}
