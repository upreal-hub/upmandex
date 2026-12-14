"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Position={x:number;y:number;zoom:number};
const initial:Position={x:50,y:50,zoom:100};
const clamp=(n:number)=>Math.max(0,Math.min(100,Math.round(n)));

export default function Artwork({upmans=[]}:{upmans?:{slug:string;name:string}[]}) {
  const [slug,setSlug]=useState("");
  const [file,setFile]=useState<Blob|null>(null);
  const [position,setPosition]=useState(initial);
  const [trim,setTrim]=useState(true);
  const [preview,setPreview]=useState<{confirmation:string;preview:string}|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const bitmap=useRef<HTMLCanvasElement|null>(null);
  const drag=useRef<{x:number;y:number;origin:Position}|null>(null);
  const [revision,setRevision]=useState(0);

  useEffect(()=>{
    if(!file){bitmap.current=null;return;}
    let cancelled=false;
    const url=URL.createObjectURL(file);
    const img=new window.Image();
    img.onload=()=>{
      if(cancelled)return;
      const source=document.createElement("canvas");
      source.width=img.naturalWidth;source.height=img.naturalHeight;
      if(source.width*source.height>16_000_000){setMessage("Image dimensions are too large.");return;}
      const ctx=source.getContext("2d",{willReadFrequently:true});
      if(!ctx)return;
      ctx.drawImage(img,0,0);
      if(trim){
        const {data}=ctx.getImageData(0,0,source.width,source.height);
        let l=source.width,t=source.height,r=-1,b=-1;
        for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++)if(data[(y*source.width+x)*4+3]){
          l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);
        }
        if(r<l){setMessage("The image is fully transparent.");return;}
        const trimmed=document.createElement("canvas");trimmed.width=r-l+1;trimmed.height=b-t+1;
        trimmed.getContext("2d")?.drawImage(source,l,t,trimmed.width,trimmed.height,0,0,trimmed.width,trimmed.height);
        bitmap.current=trimmed;
      } else bitmap.current=source;
      setRevision(v=>v+1);
    };
    img.onerror=()=>{if(!cancelled)setMessage("Unable to display this image.");};
    img.src=url;
    return ()=>{cancelled=true;URL.revokeObjectURL(url);};
  },[file,trim]);
  useEffect(()=>{
    const ctx=canvas.current?.getContext("2d"),img=bitmap.current;
    if(!ctx)return;
    ctx.clearRect(0,0,512,512);
    if(!file||!img)return;
    const scale=512*position.zoom/100/Math.max(img.width,img.height);
    const w=img.width*scale,h=img.height*scale;
    ctx.drawImage(img,512*position.x/100-w/2,512*position.y/100-h/2,w,h);
  },[position,revision,file]);

  function change(next:Position){setPosition(next);setPreview(null);}
  function choose(blob:Blob|null){bitmap.current=null;setFile(blob);setPreview(null);setPosition(initial);setMessage("");}
  async function loadOriginal(){
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/admin/workspace/artwork?slug="+encodeURIComponent(slug),{cache:"no-store"});
      if(!response.ok)throw new Error("Original unavailable here. Upload its source file instead.");
      choose(await response.blob());
    }catch(error){setMessage(error instanceof Error?error.message:"Original unavailable.");}
    finally{setBusy(false);}
  }
  async function submit(){
    if(busy||!file||!slug)return;
    const body=new FormData();
    body.set("slug",slug);body.set("image",file,"original");
    for(const [key,value] of Object.entries(position))body.set(key,String(value));
    body.set("trim",String(trim));
    if(preview)body.set("confirmation",preview.confirmation);
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/admin/workspace/artwork",{method:"POST",body});
      const data=await response.json();
      if(!response.ok){setPreview(null);throw new Error(data.error);}
      if(preview){setPreview(null);setMessage("Illustration updated. Original preserved.");}
      else setPreview(data);
    }catch(error){setMessage(error instanceof Error?error.message:"Upload unavailable.");}
    finally{setBusy(false);}
  }
  const checker={backgroundColor:"#b9d1e5",backgroundImage:"conic-gradient(#e6eff7 25%,transparent 0 50%,#e6eff7 0 75%,transparent 0)",backgroundSize:"24px 24px"};
  return <form className="space-y-4 rounded border p-4" onSubmit={event=>{event.preventDefault();void submit();}}>
    <h2 className="text-xl font-bold">Upman illustration</h2>
    <fieldset disabled={busy} className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">Upman {upmans.length?<select required value={slug} onChange={e=>{setSlug(e.target.value);choose(null);}}><option value="">Choose an Upman</option>{upmans.map(u=><option key={u.slug} value={u.slug}>{u.name}</option>)}</select>:<input required value={slug} onChange={e=>{setSlug(e.target.value);choose(null);}} className="rounded border"/>}</label>
        <button type="button" className="button" disabled={!slug} onClick={()=>void loadOriginal()}>Load current original</button>
        <label className="grid gap-1">Or upload original <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>choose(e.target.files?.[0]??null)}/></label>
      </div>
      <div className="flex flex-wrap items-start gap-5">
        <div className="grid gap-2">
          <p>Crop frame · drag to reposition</p>
          <canvas ref={canvas} width={512} height={512} aria-label="Illustration crop preview" className="rounded-xl border" style={{...checker,width:"min(320px, 72vw)",height:"auto",touchAction:"none",cursor:file?"grab":"default"}}
            onPointerDown={e=>{if(!file||busy)return;drag.current={x:e.clientX,y:e.clientY,origin:position};e.currentTarget.setPointerCapture(e.pointerId);}}
            onPointerMove={e=>{const d=drag.current;if(!d)return;const {width,height}=e.currentTarget.getBoundingClientRect();change({...d.origin,x:clamp(d.origin.x+(e.clientX-d.x)*100/width),y:clamp(d.origin.y+(e.clientY-d.y)*100/height)});}}
            onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>
        </div>
        <div className="grid flex-1 min-w-48 gap-3">
          {(["zoom","x","y"] as const).map(key=><label key={key} className="grid gap-1">{key==="zoom"?"Zoom":key==="x"?"Horizontal position":"Vertical position"} · {position[key]}%<input type="range" min={key==="zoom"?25:0} max={key==="zoom"?300:100} value={position[key]} onChange={e=>change({...position,[key]:Number(e.target.value)})}/></label>)}
          <label><input type="checkbox" checked={trim} onChange={e=>{setTrim(e.target.checked);setPreview(null);}}/> Remove transparent margins</label>
          <button type="button" className="button" onClick={()=>{change(initial);setTrim(true);}}>Reset crop</button>
        </div>
        {preview&&<div className="grid gap-2"><p>Final server preview</p><Image src={preview.preview} unoptimized alt="Proposed illustration crop" width={256} height={256} style={checker} className="rounded-xl border"/></div>}
      </div>
    </fieldset>
    <button className="button" disabled={busy||!file||!slug}>{busy?"Processing…":preview?"Save illustration":"Preview crop"}</button>
    <p role="status">{message}</p>
  </form>;
}
