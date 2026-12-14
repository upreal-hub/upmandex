"use client";

import Image from "next/image";
import Link from "next/link";
import { defaultAppearance, type AppearancePrefs, type AppearanceSlot, type QuestCosmetic } from "@/lib/appearance-model";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_PERSONAL_BACKGROUND_BYTES, PERSONAL_BACKGROUND_SIZE_ERROR } from "@/lib/personal-background-upload";

import styles from "./person.module.css";
import WardrobePreview from "./WardrobePreview";
import QuestJournalDialog from "@/components/QuestJournalDialog";
import {legacyGlowDesign} from "@/lib/v30-artwork";
import QuestAdventureProgress from "@/components/QuestAdventureProgress";
import { QuestEmblem, QuestGlow, QuestTitle, WardrobeLock, LegacyGlow } from "@/components/V30Artwork";
import {getStreamAchievementBackgroundAppearance} from "@/lib/stream-profile-backgrounds";

type CosmeticSlot = "title" | "background" | "banner" | "accent";
type CosmeticPreview = { label: string; styleKey: string } | null;

export type DisplayAchievement = {
  key: string;
  family: string;
  name: string;
  label: string;
  category: string;
  unlocked: boolean;
  trackable: boolean;
  current: number;
  target: number;
  cosmetic: Record<CosmeticSlot, CosmeticPreview>;
};

type Loadout = {
  equippedTitleAchievementKey: string | null;
  equippedBackgroundAchievementKey: string | null;
  equippedBannerAchievementKey: string | null;
  equippedAccentAchievementKey: string | null;
  equippedCustomBackgroundId: string | null;
  equippedCustomBannerId: string | null;
};

type LoadoutKey = keyof Loadout;
type CustomAsset = { id: string; type: "BACKGROUND" | "BANNER"; name: string; image: string; ownerUserId?: string | null };
type SlotConfig = { slot: CosmeticSlot; label: string; property: LoadoutKey; customProperty?: LoadoutKey };

const slots: SlotConfig[] = [
  { slot: "title", label: "Title", property: "equippedTitleAchievementKey" },
  { slot: "background", label: "Background", property: "equippedBackgroundAchievementKey", customProperty: "equippedCustomBackgroundId" },
  { slot: "banner", label: "Banner", property: "equippedBannerAchievementKey", customProperty: "equippedCustomBannerId" },
  { slot: "accent", label: "Accent", property: "equippedAccentAchievementKey" },
];

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase() || "UP";
}

export default function AchievementCustomization({
  personId,
  achievements,
  customAssets = [],
  personalBackgroundsAvailable = true,
  identity,
  loadout,
  featuredAchievementKeys,
  buttonLabel = "Customize profile",
  inline = false,
  represented = [],
  created = [],
  appearanceData,
  collection={owned:0,total:0},
}: {
  personId: string;
  achievements: DisplayAchievement[];
  customAssets?: CustomAsset[];
  personalBackgroundsAvailable?: boolean;
  identity: { displayName: string; avatar: string | null; twitchLogin: string | null };
  loadout: Loadout;
  featuredAchievementKeys: string[];
  buttonLabel?: string;
  inline?: boolean;
  represented?: {slug:string;name:string;image:string;rarity:string}[];
  created?: {slug:string;name:string;image:string;rarity:string}[];
  appearanceData?:{prefs:AppearancePrefs;catalog:QuestCosmetic[]};
  collection?:{owned:number;total:number};
}) {
  const router = useRouter();
  const [prefs,setPrefs]=useState(appearanceData?.prefs??defaultAppearance);
  const [representationDraft,setRepresentationDraft]=useState(prefs.representation);
  const [cropDraft,setCropDraft]=useState(prefs.chat);
  const [previewSettings,setPreviewSettings]=useState(false);
  const [questSelected,setQuestSelected]=useState<string|null>(null);
  const [open, setOpen] = useState(false);
  const [wardrobeView,setWardrobeView]=useState<"cosmetic"|"represent"|"chat"|"card"|null>(null);
  const [wardrobeFilter,setWardrobeFilter]=useState("All");
  const [wardrobeQuery,setWardrobeQuery]=useState("");
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>("background");
  const [equippedLoadout, setEquippedLoadout] = useState<Loadout>(loadout);
  const [previewLoadout, setPreviewLoadout] = useState<Loadout>(loadout);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const unlockedAchievements = useMemo(() => achievements.filter((achievement) => achievement.unlocked), [achievements]);
  const lockedAchievements = useMemo(() => achievements.filter((achievement) => !achievement.unlocked), [achievements]);
  const activeConfig = slots.find((item) => item.slot === activeSlot)!;
  const activeProperty = activeConfig.property;
  const activeCustomProperty = activeConfig.customProperty;
  const activeCustomAssets = useMemo(() => {
    if (!activeCustomProperty) return [];
    const type = activeSlot === "background" ? "BACKGROUND" : "BANNER";
    return customAssets.filter((asset) => asset.type === type);
  }, [activeCustomProperty, activeSlot, customAssets]);

  const options = useMemo(() => {
    if (activeSlot !== "accent") return unlockedAchievements;
    const byStyle = new Map<string, DisplayAchievement>();
    for (const achievement of unlockedAchievements) {
      const styleKey = achievement.cosmetic.accent?.styleKey;
      if (!styleKey) continue;
      const existing = byStyle.get(styleKey);
      if (!existing || achievement.key.localeCompare(existing.key) < 0) byStyle.set(styleKey, achievement);
    }
    return [...byStyle.values()];
  }, [activeSlot, unlockedAchievements]);

  useEffect(() => {
    if (!open || inline) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, saving, inline]);

  function openCustomizer() {
    setActiveSlot("background");
    setEquippedLoadout(loadout);
    setPreviewLoadout(loadout);
    setError(null);
    setSuccess(null);
    setOpen(true);
  }

  function achievementFor(key: string | null) {
    return key ? achievements.find((achievement) => achievement.key === key) ?? null : null;
  }

  function cosmeticFor(slot: CosmeticSlot, key: string | null) {
    return achievementFor(key)?.cosmetic[slot] ?? null;
  }

  function previewSelection(key: string | null) {
    if (activeSlot !== "accent" || !key) return key;
    const selectedStyle = cosmeticFor("accent", key)?.styleKey;
    const equippedKey = equippedLoadout.equippedAccentAchievementKey;
    if (selectedStyle && cosmeticFor("accent", equippedKey)?.styleKey === selectedStyle) return equippedKey;
    return key;
  }

  function previewOption(key: string | null) {
    setQuestSelected(null);
    setPreviewLoadout((current) => ({ ...current, [activeProperty]: previewSelection(key), ...(activeCustomProperty ? { [activeCustomProperty]: null } : {}) }));
    setError(null);
    setSuccess(null);
  }

  function previewCustomOption(assetId: string) {
    setQuestSelected(null);
    if (!activeCustomProperty) return;
    setPreviewLoadout((current) => ({ ...current, [activeProperty]: null, [activeCustomProperty]: assetId }));
    setError(null);
    setSuccess(null);
  }

  async function equipPreview() {
    if(inline&&questSelected&&questSlot){await saveAppearance({action:"quest",slot:questSlot,id:questSelected});return;}
    const nextLoadout: Loadout = {
      ...equippedLoadout,
      [activeProperty]: previewLoadout[activeProperty],
      ...(activeCustomProperty ? { [activeCustomProperty]: previewLoadout[activeCustomProperty] } : {}),
    };
    const selectionChanged = nextLoadout[activeProperty] !== equippedLoadout[activeProperty]
      || Boolean(activeCustomProperty && nextLoadout[activeCustomProperty] !== equippedLoadout[activeCustomProperty]);
    if (!selectionChanged && !(inline&&questSlot&&prefs[questSlot])) return;

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/people/${personId}/achievements${inline&&questSlot?"?legacySlot="+questSlot:""}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nextLoadout, featuredAchievementKeys }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(data?.error ?? "Unable to equip this cosmetic");
        setPreviewLoadout(equippedLoadout);
        return;
      }
      if(inline&&questSlot)setPrefs(current=>({...current,[questSlot]:null}));
      setEquippedLoadout(nextLoadout);
      setPreviewLoadout(nextLoadout);
      setSuccess(`${activeConfig.label} equipped.`);
      router.refresh();
    } catch {
      setError("Unable to equip this cosmetic");
      setPreviewLoadout(equippedLoadout);
    } finally {
      setSaving(false);
    }
  }

  const previewTitle = cosmeticFor("title", previewLoadout.equippedTitleAchievementKey);
  const previewBackground = cosmeticFor("background", previewLoadout.equippedBackgroundAchievementKey);
  const previewBanner = cosmeticFor("banner", previewLoadout.equippedBannerAchievementKey);
  const previewAccent = cosmeticFor("accent", previewLoadout.equippedAccentAchievementKey);
  const previewCustomBackground = customAssets.find((asset) => asset.id === previewLoadout.equippedCustomBackgroundId && asset.type === "BACKGROUND") ?? null;
  const previewCustomBanner = customAssets.find((asset) => asset.id === previewLoadout.equippedCustomBannerId && asset.type === "BANNER") ?? null;
  const questSlot:AppearanceSlot|null=activeSlot==="background"?"questBackground":activeSlot==="accent"?"questGlow":activeSlot==="title"?"questTitle":null;
  const selectedQuest=questSelected?appearanceData?.catalog.find(q=>[q.background.id,q.glow.id,q.title.id].includes(questSelected)):undefined;
  const isPreviewDifferent = (inline&&questSlot?questSelected!==prefs[questSlot]:false) || previewLoadout[activeProperty] !== equippedLoadout[activeProperty]
    || Boolean(activeCustomProperty && previewLoadout[activeCustomProperty] !== equippedLoadout[activeCustomProperty]);

  function showWardrobe(slot:CosmeticSlot) {
    setActiveSlot(slot);
    setQuestSelected(slot==="background"?prefs.questBackground:slot==="accent"?prefs.questGlow:slot==="title"?prefs.questTitle:null);
    setPreviewLoadout(equippedLoadout);
    setWardrobeQuery("");setWardrobeFilter("All");setError(null);setSuccess(null);
    setWardrobeView("cosmetic");
  }

  const labels: Record<CosmeticSlot,string>={background:"Backgrounds",accent:"Glows",title:"Titles",banner:"Profile banners"};
  const galleryNames: Record<CosmeticSlot,string>={background:"Sky Gallery",accent:"Celestial Lights",title:"Hall of Titles",banner:"Profile Banners"};
  function equippedLabel(slot:CosmeticSlot) {
    const quest=equippedQuest(slot);if(quest)return quest.name;
    const config=slots.find(item=>item.slot===slot)!;
    return (config.customProperty && customAssets.find(asset=>asset.id===equippedLoadout[config.customProperty!])?.name) || cosmeticFor(slot,equippedLoadout[config.property])?.label || (slot==="accent"?"No glow":slot==="title"?"No title":"Anniversary Default");
  }
  function artFor(slot:CosmeticSlot,styleKey:string|null,asset:CustomAsset|null,label:string) {
    if(asset)return <span className="wardrobe-background" style={{backgroundImage:`url("${asset.image}")`}}/>;
    if(slot==="background")return <span className={`wardrobe-background ${styles.page}`} data-background={styleKey??"default"}><span className={styles.profileScene}/></span>;
    if(slot==="banner")return <span className={`wardrobe-background ${styles.header}`} data-banner={styleKey??"default"}><span className={styles.headerBanner}/></span>;
    if(slot==="accent")return <LegacyGlow styleKey={styleKey} label={label}/>;
    return <span className="wardrobe-title" data-prestige={styleKey?"1":"0"}><i aria-hidden="true">{styleKey?"✦":"·"}</i><strong>{label}</strong></span>;
  }
  function equippedArt(slot:CosmeticSlot) {
    const quest=equippedQuest(slot);if(quest)return questArt(quest);
    const config=slots.find(item=>item.slot===slot)!;
    const asset=config.customProperty?customAssets.find(item=>item.id===equippedLoadout[config.customProperty!])??null:null;
    return artFor(slot,cosmeticFor(slot,equippedLoadout[config.property])?.styleKey??null,asset,equippedLabel(slot));
  }
  async function saveAppearance(input:object) {
    setSaving(true);setError(null);setSuccess(null);
    try {
      const response=await fetch(`/api/people/${personId}/appearance`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      setPrefs(data.prefs);setSuccess("Changes saved.");router.refresh();
    }catch(reason){setError(reason instanceof Error?reason.message:"Unable to save appearance.");}
    finally{setSaving(false);}
  }
  function questItem(item:QuestCosmetic,slot:CosmeticSlot) {
    return slot==="background"?item.background:slot==="accent"?item.glow:slot==="title"?item.title:null;
  }
  function equippedQuest(slot:CosmeticSlot) {
    const key=slot==="background"?prefs.questBackground:slot==="accent"?prefs.questGlow:slot==="title"?prefs.questTitle:null;
    const row=appearanceData?.catalog.find(item=>item.state==="Unlocked"&&questItem(item,slot)?.id===key);
    return row?questItem(row,slot):null;
  }
  function questArt(item:NonNullable<ReturnType<typeof questItem>>) {
    return "gradient" in item?<span className="wardrobe-background" style={{backgroundImage:String(item.gradient)}}/>:"color" in item?<QuestGlow item={{...item,color:String(item.color)}}/>:<QuestTitle item={item}/>;
  }
  const eligible=[...new Map([...represented,...created].filter(a=>a.rarity!=="Secret").map(a=>[a.slug,a])).values()];
  const equippedRepresent=prefs.representation==="none"?undefined:prefs.representation==="auto"?represented[0]:eligible.find(a=>a.slug===prefs.representation);
  const draftRepresent=representationDraft==="none"?undefined:representationDraft==="auto"?represented[0]:eligible.find(a=>a.slug===representationDraft);
  const representation=equippedRepresent?.image??"/upmans/normalupman.png";
  const wardrobe = <div className="v30-reference v30-wardrobe-shell"><div className="wardrobe-page sky-journey">
    <header className="wardrobe-hero"><Image src="/v30/cloud1.png" alt="" width={230} height={150}/><h1>Customize Profile</h1><p>Dress your corner of Cloud World for every adventure.</p><Image src="/v30/cloud4.png" alt="" width={230} height={150}/></header>
    <section className="sky-section wardrobe-wing"><h2>Your Appearance</h2><div className="wardrobe-doors">
      {(["background","represent","accent","title"] as const).map(slot=><button className={`wardrobe-door door-${slot==="accent"?"glow":slot}`} key={slot} onClick={()=>slot==="represent"?(setRepresentationDraft(prefs.representation),setWardrobeView("represent")):showWardrobe(slot)} aria-haspopup="dialog">
        <span className="wardrobe-door-art">{slot==="represent"?<Image className="wardrobe-upman" src={representation} alt="" width={160} height={160}/>:equippedArt(slot)}</span><span className="wardrobe-door-label"><span className="wardrobe-equipped-name">{slot==="represent"?equippedRepresent?.name??"NormalUpman fallback":equippedLabel(slot)}</span><span className="wardrobe-action">{slot==="represent"?"Represented Upman":labels[slot]}</span></span>
      </button>)}
    </div></section>
    <section className="sky-section wardrobe-wing"><h2>Preview &amp; Adjust</h2><div className="wardrobe-scenes">
      {(["chat","card"] as const).map(view=><article key={view} className={`wardrobe-${view}-entry`}><div className="wardrobe-scene-art"><QuestEmblem family={view==="chat"?"activities":"collector"}/></div><div><h3>Your {view==="chat"?"Chat":"Card"}</h3><p>{view==="chat"?"Preview your stream messages and adjust their framing.":"Compose and share your Cloud World collection card."}</p><div className="wardrobe-action-row"><button className="wardrobe-action" onClick={()=>{setPreviewSettings(false);setCropDraft(prefs[view]);setWardrobeView(view);setError(null);setSuccess(null);}}>Preview my {view==="chat"?"Chat":"Card"}</button><button className="wardrobe-secondary" onClick={()=>{setPreviewSettings(true);setCropDraft(prefs[view]);setWardrobeView(view);setError(null);setSuccess(null);}}>{view==="chat"?"Chat":"Card"} Settings</button></div></div></article>)}
    </div><div className="wardrobe-profile-link"><Link className="button wardrobe-secondary" href={`/people/${personId}`}>Preview Public Profile</Link></div></section>
    <section className="sky-section wardrobe-wing"><h2>Your Adventures</h2><div className="wardrobe-adventures">
      <article className="wardrobe-adventure"><div className="wardrobe-adventure-art"><QuestEmblem family="collector" level={4}/><Image src="/v30/cloud4.png" alt="" className="sky-art" width={120} height={80}/></div><div><h3>Quest Journal</h3><QuestAdventureProgress/><QuestJournalDialog className="button wardrobe-action">Open Quest Journal</QuestJournalDialog></div></article>
      <article className="wardrobe-adventure"><div className="wardrobe-adventure-art"><QuestEmblem family="creations" level={3}/><Image src="/v30/cloud1.png" alt="" className="sky-art" width={120} height={80}/></div><div><h3>Your Creations</h3><p>Share your next creation with Cloud World.</p><div className="wardrobe-action-row"><Link href="/submit-upman" className="button wardrobe-action">Submit an Upman</Link><Link href={`/people/${personId}/art`} className="button wardrobe-secondary">My Creations</Link></div></div></article>
    </div></section>
    <div className="wardrobe-profile-link"><Link className="button wardrobe-secondary" href="/profile/discord">Linked Accounts</Link><button className="wardrobe-secondary" onClick={()=>showWardrobe("banner")}>Profile banners</button></div>
    {wardrobeView&&<div className="archive-dialog-backdrop" onClick={()=>!saving&&setWardrobeView(null)}><section className="archive-dialog wardrobe-react-dialog" role="dialog" aria-modal="true" aria-label={wardrobeView==="cosmetic"?galleryNames[activeSlot]:wardrobeView} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape"&&!saving)setWardrobeView(null);}}>
      <div className="modal-head"><h2>{wardrobeView==="cosmetic"?galleryNames[activeSlot]:wardrobeView==="represent"?"Upman Archives":previewSettings?(wardrobeView==="chat"?"Chat Settings":"Card Settings"):(wardrobeView==="chat"?"Preview my Chat":"Preview my Card")}</h2><button disabled={saving} onClick={()=>setWardrobeView(null)}>Close</button></div>
      {wardrobeView==="cosmetic"?<>
        <div className="wardrobe-toolbar">{activeSlot==="background"&&personalBackgroundsAvailable&&<PersonalBackgroundControls personId={personId} asset={customAssets.find(a=>a.type==="BACKGROUND"&&a.ownerUserId)??null} onChanged={()=>router.refresh()}/>}
          <label className="wardrobe-search">Search {labels[activeSlot].toLowerCase()}<input type="search" value={wardrobeQuery} onChange={e=>setWardrobeQuery(e.target.value)}/></label>
          <nav className="wardrobe-filters">{["All","Unlocked","Locked",...(activeCustomProperty?["Custom"]:[])].map(f=><button className="quest-tier" key={f} aria-pressed={wardrobeFilter===f} onClick={()=>setWardrobeFilter(f)}>{f}</button>)}</nav>
        </div>
        <div className="wardrobe-panel" data-kind={activeSlot==="accent"?"Glow":activeSlot==="title"?"Title":"Background"}><div className="wardrobe-library">
          {wardrobeFilter!=="Locked"&&wardrobeFilter!=="Custom"&&<button className="wardrobe-item" data-status={previewLoadout[activeProperty]===null?"equipped":"unlocked"} onClick={()=>previewOption(null)}><span className="wardrobe-thumb"><span className="wardrobe-thumb-art">{artFor(activeSlot,null,null,"Default")}</span></span><strong>Default</strong></button>}
          {achievements.filter(a=>a.cosmetic[activeSlot] && (wardrobeFilter==="All"||wardrobeFilter==="Unlocked"&&a.unlocked||wardrobeFilter==="Locked"&&!a.unlocked) && a.cosmetic[activeSlot]!.label.toLowerCase().includes(wardrobeQuery.toLowerCase())).map(a=>{
            const selected=previewLoadout[activeProperty]===a.key, equipped=equippedLoadout[activeProperty]===a.key, status=equipped?"equipped":a.unlocked?"unlocked":"locked";
            return <button key={a.key} className="wardrobe-item" data-status={status} aria-pressed={selected} onClick={()=>previewOption(a.key)}><span className="wardrobe-thumb"><span className="wardrobe-thumb-art">{artFor(activeSlot,a.cosmetic[activeSlot]!.styleKey,null,a.cosmetic[activeSlot]!.label)}</span>{!a.unlocked&&<WardrobeLock/>}</span><strong>{a.cosmetic[activeSlot]!.label}</strong><small className="wardrobe-status" data-status={status}>{equipped?"Equipped":a.unlocked?"Unlocked":"Locked"}</small></button>;
          })}
          {questSlot&&appearanceData?.catalog.filter(q=>{
            const item=questItem(q,activeSlot);return item&&(wardrobeFilter==="All"||wardrobeFilter==="Unlocked"&&q.state==="Unlocked"||wardrobeFilter==="Locked"&&q.state!=="Unlocked")&&item.name.toLowerCase().includes(wardrobeQuery.toLowerCase());
          }).map(q=>{const item=questItem(q,activeSlot)!;const equipped=prefs[questSlot]===item.id;return <button key={item.id} className="wardrobe-item" data-status={equipped?"equipped":q.state==="Unlocked"?"unlocked":q.state==="Reward Available"?"reward":"locked"} aria-pressed={questSelected===item.id} onClick={()=>setQuestSelected(item.id)}><span className="wardrobe-thumb"><span className="wardrobe-thumb-art">{questArt(item)}</span>{q.state==="Locked"&&<WardrobeLock/>}</span><strong>{item.name}</strong><small>{equipped?"Equipped":q.state}</small></button>;})}
          {["All","Unlocked","Custom"].includes(wardrobeFilter)&&activeCustomAssets.filter(a=>a.name.toLowerCase().includes(wardrobeQuery.toLowerCase())).map(a=><button key={a.id} className="wardrobe-item" data-status={activeCustomProperty&&equippedLoadout[activeCustomProperty]===a.id?"equipped":"unlocked"} aria-pressed={activeCustomProperty&&previewLoadout[activeCustomProperty]===a.id} onClick={()=>previewCustomOption(a.id)}><span className="wardrobe-thumb"><span className="wardrobe-thumb-art">{artFor(activeSlot,null,a,a.name)}</span></span><strong>{a.name}</strong></button>)}
        </div><section className="wardrobe-detail"><div className="wardrobe-display">{selectedQuest&&questItem(selectedQuest,activeSlot)?questArt(questItem(selectedQuest,activeSlot)!):artFor(activeSlot,cosmeticFor(activeSlot,previewLoadout[activeProperty])?.styleKey??null,(activeCustomProperty&&customAssets.find(a=>a.id===previewLoadout[activeCustomProperty]))||null,cosmeticFor(activeSlot,previewLoadout[activeProperty])?.label??"Default")}</div>
          <span className="pill">{isPreviewDifferent?"Preview":"Equipped"}</span><h3>{(selectedQuest&&questItem(selectedQuest,activeSlot)?.name)||(activeCustomProperty&&customAssets.find(a=>a.id===previewLoadout[activeCustomProperty])?.name)||cosmeticFor(activeSlot,previewLoadout[activeProperty])?.label||"Default"}</h3>
          <button className="wardrobe-action" disabled={saving||!isPreviewDifferent||Boolean(selectedQuest&&selectedQuest.state!=="Unlocked")||(!selectedQuest&&Boolean(previewLoadout[activeProperty])&&!achievements.some(a=>a.key===previewLoadout[activeProperty]&&a.unlocked))} onClick={()=>void equipPreview()}>{saving?"Equipping…":"Equip"}</button>{error&&<p role="alert">{error}</p>}{success&&<p role="status">{success}</p>}
        </section></div>
            </>:wardrobeView==="represent"?<div className="wardrobe-panel" data-kind="Represent"><div className="wardrobe-library">
        {[{slug:"auto",name:"Historical association",image:represented[0]?.image??"/upmans/normalupman.png",rarity:""},{slug:"none",name:"NormalUpman fallback",image:"/upmans/normalupman.png",rarity:""},...eligible].map(a=><button className="wardrobe-item" key={a.slug} aria-pressed={representationDraft===a.slug} data-status={prefs.representation===a.slug?"equipped":"unlocked"} onClick={()=>setRepresentationDraft(a.slug)}><span className="wardrobe-thumb"><Image src={a.image} className="wardrobe-upman" width={140} height={140} alt=""/></span><strong>{a.name}</strong><small>{prefs.representation===a.slug?"Equipped":a.rarity||"Available"}</small></button>)}
        </div><section className="wardrobe-detail"><div className="wardrobe-display"><Image src={draftRepresent?.image??"/upmans/normalupman.png"} className="wardrobe-upman" alt="" width={200} height={200}/></div><h3>{draftRepresent?.name??"NormalUpman fallback"}</h3><button className="wardrobe-action" disabled={saving||representationDraft===prefs.representation} onClick={()=>void saveAppearance({action:"represent",slug:representationDraft})}>Equip</button><Link className="button wardrobe-secondary" href="/submit-upman">Submit an Upman</Link>{error&&<p role="alert">{error}</p>}{success&&<p role="status">{success}</p>}</section></div>
        :<><WardrobePreview mode={wardrobeView} settings={previewSettings} onSettings={value=>{setPreviewSettings(value);if(!value)setCropDraft(prefs[wardrobeView]);}} crop={cropDraft} onCrop={setCropDraft} onSave={()=>void saveAppearance({action:"crop",mode:wardrobeView,crop:cropDraft})} saving={saving}
          representedName={equippedRepresent?.name??"NormalUpman"} glowId={prefs.questGlow} titleId={prefs.questTitle} name={identity.displayName} login={identity.twitchLogin} avatar={identity.avatar} upman={representation} title={equippedLabel("title")} owned={collection.owned} total={collection.total}
          background={(()=>{const q=equippedQuest("background");if(q&&"gradient" in q)return String(q.gradient);const tokens=getStreamAchievementBackgroundAppearance(cosmeticFor("background",equippedLoadout.equippedBackgroundAchievementKey)?.styleKey??"");return tokens?`linear-gradient(${tokens.angle},${tokens.skyTop},${tokens.skyBottom})`:"linear-gradient(135deg,#d6edff,#729dde)";})()}
          image={equippedQuest("background")?null:customAssets.find(a=>a.id===equippedLoadout.equippedCustomBackgroundId)?.image??null}
          glow={(()=>{const q=equippedQuest("accent");return q&&"color" in q?String(q.color):legacyGlowDesign(cosmeticFor("accent",equippedLoadout.equippedAccentAchievementKey)?.styleKey??null).color;})()}/>
          {error&&<p role="alert">{error}</p>}{success&&<p role="status">{success}</p>}</>}
    </section></div>}
  </div></div>;
  const editor = <div className={inline ? styles.inlineCustomization : styles.customizationOverlay} onMouseDown={(event) => event.target === event.currentTarget && !saving && setOpen(false)}>
        <section className={styles.customizationDialog} role={inline ? undefined : "dialog"} aria-modal={inline ? undefined : true} aria-labelledby="customize-profile-title">
          <header className={styles.customizerHeader}>
            <div><p className={styles.eyebrow}>YOUR PROFILE</p><h2 id="customize-profile-title">Customize profile</h2><p>Preview rewards freely. Equip only what you want to keep.</p></div>
            {!inline && <button type="button" onClick={() => setOpen(false)} disabled={saving} aria-label="Close profile customizer">Close</button>}
          </header>

          <div className={`${styles.customizerPreview} ${styles.page}`} data-background={previewCustomBackground ? "custom" : previewBackground?.styleKey ?? "default"} data-accent={previewAccent?.styleKey ?? "default"} aria-label="Live profile preview">
            {previewCustomBackground && <span className={styles.customPreviewBackground} aria-hidden="true"><Image src={previewCustomBackground.image} alt="" fill sizes="34rem" className={styles.customProfileImage} /></span>}
            <div className={styles.profileScene} aria-hidden="true" />
            <section className={`${styles.header} ${styles.customizerPreviewHeader}`} data-banner={previewCustomBanner ? "custom" : previewBanner?.styleKey ?? "default"}>
              {previewCustomBanner
                ? <span className={styles.customPreviewBanner} aria-hidden="true"><Image src={previewCustomBanner.image} alt="" fill sizes="34rem" className={styles.customProfileImage} /></span>
                : <div className={styles.headerBanner} aria-hidden="true" />}
              {identity.avatar
                // This is the linked Twitch avatar URL already used by the public Person header.
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className={styles.avatar} src={identity.avatar} alt="" />
                : <span className={`${styles.avatar} ${styles.previewAvatarFallback}`} aria-hidden="true">{initials(identity.displayName)}</span>}
              <div className={styles.headerCopy}><p className={styles.eyebrow}>LIVE PREVIEW</p><strong className={styles.previewName}>{identity.displayName}</strong>{previewTitle && <p className={styles.equippedTitle}>✓ {previewTitle.label}</p>}{identity.twitchLogin && <p className={styles.previewTwitch}>@{identity.twitchLogin}</p>}</div>
            </section>
          </div>

          <div className={styles.slotTabs} role="tablist" aria-label="Cosmetic slots">
            {slots.map((item) => <button key={item.slot} type="button" role="tab" aria-selected={activeSlot === item.slot} onClick={() => { setActiveSlot(item.slot); setError(null); setSuccess(null); }}>{item.label}</button>)}
          </div>

          <section className={styles.slotGallery} aria-labelledby="cosmetic-gallery-title">
            <div className={styles.galleryHeading}><div><p className={styles.eyebrow}>CHOOSE A REWARD</p><h3 id="cosmetic-gallery-title">{activeConfig.label}</h3></div><span>{options.length} unlocked</span></div>
            {(activeSlot === "background" || activeSlot === "banner") && <p className={styles.sourceHeading}>Achievement {activeConfig.label.toLowerCase()}s</p>}
            <div className={`${styles.galleryOptions} ${styles[`gallery${activeConfig.label}`]}`}>
              <CosmeticOption slot={activeSlot} achievement={null} selected={previewLoadout[activeProperty] === null && (!activeCustomProperty || previewLoadout[activeCustomProperty] === null)} equipped={equippedLoadout[activeProperty] === null && (!activeCustomProperty || equippedLoadout[activeCustomProperty] === null)} onPreview={() => previewOption(null)} />
              {options.map((achievement) => {
                const cosmetic = achievement.cosmetic[activeSlot];
                const optionKey = previewSelection(achievement.key);
                const selected = previewLoadout[activeProperty] === optionKey;
                const equipped = activeSlot === "accent"
                  ? cosmetic?.styleKey === cosmeticFor("accent", equippedLoadout.equippedAccentAchievementKey)?.styleKey
                  : equippedLoadout[activeProperty] === achievement.key;
                return cosmetic ? <CosmeticOption key={achievement.key} slot={activeSlot} achievement={achievement} selected={selected} equipped={Boolean(equipped)} onPreview={() => previewOption(achievement.key)} /> : null;
              })}
            </div>
            {activeCustomProperty && <>
              <p className={styles.sourceHeading}>Custom {activeConfig.label.toLowerCase()}s</p>
              {activeSlot === "background" && (personalBackgroundsAvailable
                ? <PersonalBackgroundControls personId={personId} asset={customAssets.find((asset) => asset.type === "BACKGROUND" && asset.ownerUserId) ?? null} onChanged={() => router.refresh()} />
                : <p className={styles.noCustomAssets}>Personal background uploads will be available after this Preview database is updated.</p>)}
              {activeCustomAssets.length
                ? <div className={`${styles.galleryOptions} ${styles.customAssetOptions}`}>
                  {activeCustomAssets.map((asset) => <CustomCosmeticOption key={asset.id} slot={activeSlot as "background" | "banner"} asset={asset} selected={previewLoadout[activeCustomProperty] === asset.id} equipped={equippedLoadout[activeCustomProperty] === asset.id} onPreview={() => previewCustomOption(asset.id)} />)}
                </div>
                : <p className={styles.noCustomAssets}>No custom {activeConfig.label.toLowerCase()}s are available yet.</p>}
            </>}
          </section>

          <div className={styles.customizerActions}><p>{isPreviewDifferent ? `Previewing a new ${activeConfig.label.toLowerCase()}.` : "This selection is currently equipped."}</p><button type="button" onClick={equipPreview} disabled={saving || !isPreviewDifferent}>{saving ? "Equipping…" : `Equip ${activeConfig.label}`}</button></div>
          {error && <p className={styles.customizationError} role="alert">{error}</p>}
          {success && <p className={styles.customizationSuccess} role="status">{success}</p>}

          <details className={styles.lockedRewards}><summary>🔒 More to discover <span>{lockedAchievements.length}</span></summary><div>{lockedAchievements.map((achievement) => <article key={achievement.key}><strong>🔒 {achievement.cosmetic[activeSlot]?.label ?? achievement.name}</strong><span>{achievement.name} · {achievement.label}</span><small>{achievement.trackable ? `${achievement.current} / ${achievement.target}` : "Tracking coming later"}</small></article>)}</div></details>
        </section>
      </div>;
  return inline ? wardrobe : <><button type="button" className={styles.customizeButton} onClick={openCustomizer}>{buttonLabel}</button>{open && createPortal(editor, document.body)}</>;
}

function PersonalBackgroundControls({ personId, asset, onChanged }: { personId: string; asset: CustomAsset | null; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > MAX_PERSONAL_BACKGROUND_BYTES) {
      setError(PERSONAL_BACKGROUND_SIZE_ERROR);
      return;
    }
    setBusy(true); setError(null);
    try {
      const form = new FormData(); form.set("image", file);
      const response = await fetch(`/api/people/${personId}/personal-background`, { method: "POST", body: form });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? (response.status === 413 ? PERSONAL_BACKGROUND_SIZE_ERROR : "Unable to save your background"));
      onChanged();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save your background"); } finally { setBusy(false); }
  }
  async function remove() {
    if (!asset || !window.confirm("Remove your personal background? Your profile will return to its current official background.")) return;
    setBusy(true); setError(null);
    try {
      const response = await fetch(`/api/people/${personId}/personal-background`, { method: "DELETE" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "Unable to remove your background");
      onChanged();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to remove your background"); } finally { setBusy(false); }
  }
  return <section className={styles.personalBackground} aria-labelledby="personal-background-title">
    <div><p className={styles.sourceHeading}>My Custom Background</p><h4 id="personal-background-title">Your own sky</h4><p>PNG, JPEG or WebP up to 4 MiB, 4096 pixels per side and 16 megapixels.</p></div>
    {asset && <div className={styles.personalBackgroundPreview}><Image src={asset.image} alt="Your personal background" fill sizes="(max-width: 640px) 100vw, 18rem" className={styles.customProfileImage} /></div>}
    {error && <p className={styles.personalBackgroundError} role="alert">{error}</p>}
    <div className={styles.personalBackgroundActions}><button type="button" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Saving…" : asset ? "Replace image" : "Upload image"}</button>{asset && <button type="button" disabled={busy} onClick={remove}>Remove</button>}</div>
    <input ref={input} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} />
  </section>;
}

function CustomCosmeticOption({ slot, asset, selected, equipped, onPreview }: { slot: "background" | "banner"; asset: CustomAsset; selected: boolean; equipped: boolean; onPreview: () => void }) {
  return <button type="button" className={`${styles.cosmeticOption} ${styles.customCosmeticOption}`} data-slot={slot} data-selected={selected} data-equipped={equipped} onClick={onPreview} aria-pressed={selected}>
    <span className={styles.customOptionMedia}><Image src={asset.image} alt="" fill sizes="(max-width: 430px) 100vw, 14rem" className={styles.customProfileImage} /></span>
    <span className={styles.optionCopy}><strong>{asset.ownerUserId ? "My custom background" : asset.name}</strong><small>{asset.ownerUserId ? "Personal background" : `Custom ${slot}`}</small><em>{equipped ? "✓ Equipped" : selected ? "✧ Previewing" : "Preview"}</em></span>
  </button>;
}

function CosmeticOption({ slot, achievement, selected, equipped, onPreview }: { slot: CosmeticSlot; achievement: DisplayAchievement | null; selected: boolean; equipped: boolean; onPreview: () => void }) {
  const cosmetic = achievement?.cosmetic[slot] ?? null;
  const label = cosmetic?.label ?? "Anniversary Default";
  const source = achievement ? `${achievement.name} · ${achievement.label}` : "No achievement cosmetic";
  const styleKey = cosmetic?.styleKey ?? "default";

  return <button type="button" className={styles.cosmeticOption} data-slot={slot} data-selected={selected} data-equipped={equipped} data-style={styleKey} onClick={onPreview} aria-pressed={selected}>
    {slot === "background" && <span className={`${styles.optionScene} ${styles.page}`} data-background={styleKey}><span className={styles.profileScene} aria-hidden="true" /></span>}
    {slot === "banner" && <span className={`${styles.optionBanner} ${styles.header}`} data-banner={styleKey}><span className={styles.headerBanner} aria-hidden="true" /></span>}
    {slot === "accent" && <span className={styles.optionAccent} data-accent={styleKey} aria-hidden="true" />}
    <span className={styles.optionCopy}><strong>{label}</strong><small>{source}</small><em>{equipped ? "✓ Equipped" : selected ? "✧ Previewing" : "Unlocked · Preview"}</em></span>
  </button>;
}
