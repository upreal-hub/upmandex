"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { centered, cropImageStyle, fieldKeys, fields, parseCrop, type Crop, type Entry } from "@/lib/garticdle-fields";
import styles from "./game.module.css";

export default function Editor({entry,records,cancel,save,submission=false,owner=false}: {entry?:Entry;records:Pick<Entry,"creator"|"clues">[];cancel:()=>void;save:(form:FormData)=>Promise<void>;submission?:boolean;owner?:boolean}) {
  const [identity,setIdentity]=useState({name:entry?.name??"",creator:entry?.creator??""});
  const [palette,setPalette]=useState(entry?.clues.colors?.join(", ")??"");
  const [upload,setUpload]=useState<{file:File;url:string}>();
  const [pendingUpload,setPendingUpload]=useState<{file:File;url:string}>();
  const urls=useRef(new Set<string>());
  const [crop,setCrop]=useState<Crop>(entry?.crop??centered);
  const [draft,setDraft]=useState<Crop>();
  const [busy,setBusy]=useState(false);
  const [imageError,setImageError]=useState("");
  const pointer=useRef<{x:number;y:number;size:number;crop:Crop}|null>(null);
  useEffect(()=>{
    const resources=urls.current;
    return ()=>{ for(const url of resources)URL.revokeObjectURL(url); };
  },[]);
  const source=pendingUpload?.url || upload?.url ||(entry?.hasPortrait?"/api/garticdle/picture?id="+entry.id:"");
  const effective=draft??crop;
  function drag(e:PointerEvent<HTMLDivElement>) {
    if(!pointer.current)return;
    const start=pointer.current;
    setDraft(parseCrop({...start.crop,x:start.crop.x+(e.clientX-start.x)*100/start.size,y:start.crop.y+(e.clientY-start.y)*100/start.size}));
  }
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(draft||busy)return;
    const form=new FormData(e.currentTarget);
    form.set("id",entry?.id??"");
    form.set("active",String(form.has("active")));
    form.set("crop",JSON.stringify(crop));
    if(upload)form.set("picture",upload.file);
    setBusy(true);
    try{await save(form);}finally{setBusy(false);}
  }
  return <form className={styles.panel} onSubmit={submit}>
    <h2>{entry?"Edit OC":"Submit an OC"}</h2><div className={styles.editorLayout}><div className={styles.editorFields}><fieldset><legend>Character identity</legend>
    <div className={styles.formGrid}>
      <label>OC Name <input name="name" required maxLength={80} value={identity.name} onChange={event=>setIdentity({...identity,name:event.target.value})}/></label>
      <label>Creator <input name="creator" required maxLength={80} value={identity.creator} onChange={event=>setIdentity({...identity,creator:event.target.value})} list="garticdle-creators"/></label>
      <datalist id="garticdle-creators">{[...new Set(records.map(oc=>oc.creator))].map(creator=><option key={creator} value={creator}/>)}</datalist>
    </div></fieldset><fieldset><legend>Appearance</legend><div className={styles.formGrid}>{fieldKeys.filter(field=>field!=="features"&&field!=="accessories").map(field=><label key={field}>{fields[field]}
        <input name={field} maxLength={240} defaultValue={field==="colors"?undefined:entry?.clues[field]?.join(", ")??""} value={field==="colors"?palette:undefined} onChange={field==="colors"?event=>setPalette(event.target.value):undefined}
          list={"garticdle-"+field} placeholder="Unknown"/>
        <datalist id={"garticdle-"+field}>{[...new Set(["Unknown","None","N/A",...records.flatMap(oc=>oc.clues[field]??[])])].map(value=><option key={value} value={value}/>)}</datalist>
      </label>)}
    </div>
    <div className={styles.swatches} aria-label="Main color shortcuts">{["Blue","Lavender","Pink","Gold","Green","Black","White"].map(color=><button key={color} type="button" aria-label={"Add "+color} onClick={()=>setPalette(current=>[...new Set([...current.split(",").map(value=>value.trim()).filter(Boolean),color])].join(", "))} style={{background:color}} />)}</div>
    </fieldset><fieldset><legend>Features and accessories</legend><div className={styles.formGrid}>{(["features","accessories"] as const).map(field=><label key={field}>{fields[field]}<input name={field} maxLength={240} placeholder="Unknown" defaultValue={entry?.clues[field]?.join(", ")}/></label>)}</div>
    <p>Separate multiple values with commas. Use None for a confirmed absence, N/A for a field that does not apply, or Unknown if unsure.</p></fieldset></div><aside className={styles.editorPreview}><fieldset><legend>Illustration and crop</legend>
    <label>OC Picture <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
      const next=e.target.files?.[0];
      if(!next)return;
      if(next.size>4*1024*1024){setImageError("Maximum image size is 4 MB.");return;}
      setImageError("");
      const url=URL.createObjectURL(next);
      urls.current.add(url);
      setPendingUpload({file:next,url});
      setDraft(centered);
    }}/></label>
    {imageError&&<p role="alert">{imageError}</p>}
    {source&&<div className={styles.cropBox}>
      <div className={styles.cropCircle} onPointerDown={e=>{
        if(!draft)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current={x:e.clientX,y:e.clientY,size:e.currentTarget.clientWidth,crop:draft};
      }} onPointerMove={drag} onPointerUp={()=>{pointer.current=null;}} onPointerCancel={()=>{pointer.current=null;}}>
        {/* eslint-disable-next-line @next/next/no-img-element -- preview keeps the original image with an editable crop */}
        <img src={source} alt="Circular portrait preview" style={cropImageStyle(effective)} draggable={false} onLoad={e=>{
          const img=e.currentTarget;
          setDraft(value=>value?parseCrop({...value,ratio:img.naturalWidth/img.naturalHeight}):value);
        }} onError={()=>setImageError("This image could not be opened.")}/>
      </div>
      {draft?<div className={styles.cropControls}>
        <label>Zoom <input type="range" min="1" max="5" step=".05" value={draft.zoom} onChange={e=>setDraft({...draft,zoom:+e.target.value})}/></label>
        <label>Horizontal position <input type="range" min="-200" max="200" value={draft.x} onChange={e=>setDraft({...draft,x:+e.target.value})}/></label>
        <label>Vertical position <input type="range" min="-200" max="200" value={draft.y} onChange={e=>setDraft({...draft,y:+e.target.value})}/></label>
        <button type="button" onClick={()=>setDraft({...centered,ratio:draft.ratio})}>Center image</button><button type="button" onClick={()=>{setCrop(draft);setDraft(undefined);if(pendingUpload){setUpload(pendingUpload);setPendingUpload(undefined);}}}>Confirm crop</button>
        <button type="button" onClick={()=>{setDraft(undefined);setPendingUpload(undefined);setImageError("");}}>Cancel crop</button>
      </div>:<button type="button" onClick={()=>setDraft(crop)}>Adjust crop</button>}
    </div>}
    {(submission||owner) && upload && <label className={styles.toggle}>
      <input type="checkbox" name="pictureRights" value="confirmed" required />
      I own this illustration or have permission to publish it on UPMANDEX.
    </label>}
    {!submission&&!owner&&<label className={styles.toggle}><input type="checkbox" name="active" defaultChecked={entry?.active??false}/> Active in the playable catalogue</label>}
    <div className={styles.cardPreview}><strong>{identity.name||"OC name"}</strong><span>Created by {identity.creator||"Creator"}</span>{palette&&<small>{palette}</small>}</div></fieldset></aside></div><div className={styles.adminToolbar}><button className={styles.action} disabled={!!draft||busy||!!imageError} type="submit">{busy?"Saving…":submission?"Submit OC":"Save OC"}</button>
      <button type="button" onClick={cancel}>Cancel</button></div>
  </form>;
}
