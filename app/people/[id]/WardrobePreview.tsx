"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import Image from "next/image";
import {questDesign} from "@/lib/v30-artwork";
import {appearanceLimits,defaultAppearanceCrop,type AppearanceCrop} from "@/lib/appearance-model";

type Props={settings:boolean;onSettings:(value:boolean)=>void;representedName:string;glowId:string|null;titleId:string|null;mode:"chat"|"card";crop:AppearanceCrop;onCrop:(crop:AppearanceCrop)=>void;onSave:()=>void;saving:boolean;name:string;login:string|null;avatar:string|null;upman:string;title:string;background:string;image:string|null;glow:string;owned:number;total:number};
const labels={size:"Upman size",zoom:"Background zoom",x:"Horizontal position",y:"Vertical position"} as const;
function load(src:string|null){return new Promise<HTMLImageElement|null>(resolve=>{if(!src){resolve(null);return;}const img=new window.Image();if(/^https?:/.test(src))img.crossOrigin="anonymous";img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=src;});}
function drawImage(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number,cover=false,zoom=1,px=.5,py=.5){const scale=(cover?Math.max:Math.min)(w/img.width,h/img.height)*zoom;const width=img.width*scale,height=img.height*scale;ctx.drawImage(img,x+(w-width)*px,y+(h-height)*py,width,height);}

function upmanFrame(img:HTMLImageElement,size:number){
 const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;let sx=0,sy=0,sw=iw,sh=ih;
 try{const probe=document.createElement("canvas"),factor=Math.min(1,144/Math.max(iw,ih));probe.width=Math.max(1,Math.ceil(iw*factor));probe.height=Math.max(1,Math.ceil(ih*factor));const ctx=probe.getContext("2d",{willReadFrequently:true})!;ctx.drawImage(img,0,0,probe.width,probe.height);const pixels=ctx.getImageData(0,0,probe.width,probe.height).data;let l=probe.width,t=probe.height,r=-1,b=-1;for(let y=0;y<probe.height;y++)for(let x=0;x<probe.width;x++){if(pixels[(y*probe.width+x)*4+3]<8)continue;l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}if(r>=0){sx=Math.max(0,l-1)*iw/probe.width;sy=Math.max(0,t-1)*ih/probe.height;sw=Math.min(iw,(r+2)*iw/probe.width)-sx;sh=Math.min(ih,(b+2)*ih/probe.height)-sy;}}catch{}
 const scale=Math.min(size/sw,size*.91/sh);return {sx,sy,sw,sh,width:sw*scale,height:sh*scale};
}
export default function WardrobePreview({mode,settings,onSettings,representedName,glowId,titleId,crop,onCrop,onSave,saving,name,login,avatar,upman,title,background,image,glow,owned,total}:Props){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [message,setMessage]=useState("");
 const [rendered,setRendered]=useState("");
 const renderKey=JSON.stringify([mode,crop,avatar,upman,image,background,glow,glowId,titleId,name,login,title,owned,total,representedName]);
 const ready=rendered===renderKey;
 useEffect(()=>{
   if(mode!=="card")return;
   let cancelled=false;
   Promise.all([load(avatar),load(upman),load(image),load(glowId?questDesign(glowId,glow).source():null)]).then(([av,sprite,bg,glowArt])=>{
    if(cancelled||!canvas.current)return;
    const ctx=canvas.current.getContext("2d");if(!ctx)return;
    const w=1000,h=570;ctx.clearRect(0,0,w,h);
    const colors=background.match(/#[a-f0-9]{6}/gi)??["#729dde","#d6edff"];
    const gradient=ctx.createLinearGradient(-crop.x*w/100,0,w*crop.zoom/100,h*(1+crop.y/100));
    gradient.addColorStop(0,colors[0]);gradient.addColorStop(1,colors.at(-1)!);ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
    if(bg)drawImage(ctx,bg,0,0,w,h,true,crop.zoom/100,crop.x/100,crop.y/100);
    const shade=ctx.createRadialGradient(330,260,30,330,260,440);shade.addColorStop(0,"#102846c9");shade.addColorStop(.68,"#11284b83");shade.addColorStop(1,"#11284b00");ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    const halo=ctx.createRadialGradient(750,272,18,750,272,210);halo.addColorStop(0,glow);halo.addColorStop(1,"transparent");ctx.globalAlpha=glowArt?0:.54;ctx.fillStyle=halo;ctx.fillRect(530,60,430,430);ctx.globalAlpha=1;
    ctx.strokeStyle="#e0f6ff99";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(25,25,w-50,h-50,31);ctx.stroke();
    ctx.fillStyle="#fff6d8";
    for(const [sx,sy,r] of [[679,110,9],[902,156,12],[856,350,8],[604,390,5],[938,286,4],[505,78,5],[89,498,7],[936,464,8]]){
      ctx.beginPath();ctx.moveTo(sx,sy-r);ctx.lineTo(sx+r*.23,sy-r*.23);ctx.lineTo(sx+r,sy);ctx.lineTo(sx+r*.23,sy+r*.23);ctx.lineTo(sx,sy+r);ctx.lineTo(sx-r*.23,sy+r*.23);ctx.lineTo(sx-r,sy);ctx.lineTo(sx-r*.23,sy-r*.23);ctx.closePath();ctx.fill();
    }
    if(sprite){
      const frame=upmanFrame(sprite,280*crop.size/100);
      const {sx,sy,sw,sh,width,height}=frame;
      ctx.save();ctx.beginPath();ctx.rect(548,54,410,387);ctx.clip();
      if(glowArt){const ow=Math.min(390,Math.max(178,width+98)),oh=Math.min(352,Math.max(166,height+85));ctx.shadowColor=glow;ctx.shadowBlur=8;ctx.drawImage(glowArt,750-ow/2,272-oh/2,ow,oh);}
      ctx.shadowColor=glow;ctx.shadowBlur=glowArt?11:30;ctx.drawImage(sprite,sx,sy,sw,sh,750-width/2,272-height/2,width,height);ctx.restore();
    }
    ctx.save();ctx.beginPath();ctx.arc(136,210,65,0,Math.PI*2);ctx.clip();ctx.fillStyle="#e5f5ff";ctx.fillRect(70,144,132,132);
    if(av)drawImage(ctx,av,73,147,126,126,true);else{ctx.fillStyle="#233258";ctx.font="bold 60px system-ui";ctx.textAlign="center";ctx.fillText(name.slice(0,1),136,232);}ctx.restore();
    ctx.fillStyle="#eef9ff";ctx.font="700 23px system-ui";ctx.fillText("UPMANDEX · CLOUD WORLD",75,108);
    ctx.font="800 56px system-ui";ctx.fillText(name,220,220,392);
    ctx.font="500 23px system-ui";if(login)ctx.fillText("@"+login,223,260);
    if(title&&title!=="No title"){
      const d=titleId?questDesign(titleId):null;ctx.font=d&&d.level>=2?"bold 28px Georgia":"750 27px system-ui";const label=(d?.symbol??"✦")+"  "+title;
      const rw=Math.min(520,ctx.measureText(label).width+54);ctx.fillStyle="#233258e8";ctx.strokeStyle=d?.color??"#ffe5a7";ctx.lineWidth=d&&d.level>=2?4:2;
      ctx.beginPath();ctx.moveTo(75,320);ctx.lineTo(75+rw,320);ctx.lineTo(61+rw,347);ctx.lineTo(75+rw,374);ctx.lineTo(75,374);ctx.lineTo(87,347);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle="#ffeda9";ctx.fillText(label,101,355,466);
    }
    ctx.fillStyle="#f0f9ff";ctx.font="700 25px system-ui";ctx.fillText(owned+" / "+total+" Upmans collected",75,456);
    ctx.fillStyle="#102846b0";ctx.beginPath();ctx.roundRect(75,479,390,8,4);ctx.fill();ctx.fillStyle="#c6edff";ctx.beginPath();ctx.roundRect(75,479,390*Math.min(1,owned/Math.max(1,total)),8,4);ctx.fill();
    ctx.font="700 19px system-ui";ctx.textAlign="center";ctx.fillText(representedName,750,458,326);ctx.textAlign="start";
    setRendered(renderKey);setMessage(image&&!bg?"Custom image cannot be rendered in the exported card on this browser.":"");
   });
   return()=>{cancelled=true;};
 },[mode,crop,avatar,upman,image,background,glow,name,login,title,owned,total,glowId,titleId,representedName,renderKey]);
 async function exportCard(copy:boolean){
  if(!canvas.current||!ready)return;
  try{
   const blob=await new Promise<Blob|null>(resolve=>canvas.current?.toBlob(resolve,"image/png"));
   if(!blob)throw Error();
   if(copy){await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);setMessage("Copied image.");}
   else{const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="upmandex-card.png";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }catch{setMessage("The image could not be exported.");}
 }
 const chatStyle={"--cloud-fill":image?`url("${image}")`:background,"--cloud-size":crop.zoom+"%","--cloud-position":crop.x+"% "+crop.y+"%","--wardrobe-upman":crop.size/100} as CSSProperties;
 return <><div className={`wardrobe-preview${settings?" has-settings":""}`}>
  <div>{mode==="chat"?<div className="workshop-chat" style={chatStyle}>{["Hey Cloud World!","I just unlocked a new sky for my profile. The Pixel Daily was tricky today, but I finally got it on my last guess!","See you among the clouds."].map(copy=><div key={copy} className="message-slot"><div className="message-bubble"><i className="cloud-puff cloud-puff--top"/><i className="cloud-puff cloud-puff--bottom"/><i className="cloud-surface"/><i className="cloud-accent-line"/><Image className="upman-image" src={upman} alt="" width={110} height={110}/><div className="message-copy"><div className="identity-row"><strong className="username">{name}</strong></div><div className="message-text">{copy}</div></div></div></div>)}</div>:<canvas ref={canvas} className="wardrobe-card-canvas" width={1000} height={570} aria-label="Show My Card preview"/>}</div>
  {settings&&<fieldset className="wardrobe-settings"><legend>{mode==="chat"?"Chat":"Card"} framing</legend>{Object.entries(appearanceLimits).map(([field,[min,max]])=>{const key=field as keyof AppearanceCrop;return <label key={key}>{labels[key]} <output>{crop[key]}%</output><input type="range" min={min} max={max} value={crop[key]} onChange={e=>onCrop({...crop,[key]:Number(e.target.value)})}/></label>;})}<button className="wardrobe-secondary" onClick={()=>onCrop({...defaultAppearanceCrop})}>Reset to Default</button><button className="wardrobe-action" disabled={saving} onClick={onSave}>Save settings</button></fieldset>}
 </div><div className="wardrobe-preview-actions">{mode==="card"&&<><button className="wardrobe-action" disabled={!ready} onClick={()=>void exportCard(true)}>Copy Image</button> <button className="wardrobe-action" disabled={!ready} onClick={()=>void exportCard(false)}>Download Image</button></>} <button className="wardrobe-secondary" onClick={()=>onSettings(!settings)}>{settings?"Back to Preview":mode==="chat"?"Chat Settings":"Edit Appearance"}</button></div>{message&&<p role="status">{message}</p>}</>;
}
