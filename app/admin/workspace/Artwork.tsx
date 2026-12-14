"use client";
import Image from "next/image";
import { useState } from "react";

export default function Artwork() {
  const [preview,setPreview]=useState<{confirmation:string;preview:string}|null>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(form:HTMLFormElement,confirm:boolean) {
    if(busy)return;
    const body=new FormData(form);
    if(confirm&&preview)body.set("confirmation",preview.confirmation);
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/admin/workspace/artwork",{method:"POST",body});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error);
      if(confirm){setPreview(null);setMessage("Illustration updated. Original preserved.");}
      else setPreview(data);
    }catch(error){setMessage(error instanceof Error?error.message:"Upload unavailable.");}
    finally{setBusy(false);}
  }
  return <form className="space-y-3 rounded border p-4" onChange={()=>setPreview(null)}
    onSubmit={event=>{event.preventDefault();void submit(event.currentTarget,Boolean(preview));}}>
    <h2 className="text-xl font-bold">Upman illustration</h2>
    <div className="flex flex-wrap gap-3">
      <label>Upman slug <input name="slug" required className="rounded border" /></label>
      <label>Original <input name="image" type="file" accept="image/png,image/jpeg,image/webp" required /></label>
      <label>Zoom % <input name="zoom" type="number" defaultValue="100" min="100" max="300" required /></label>
      <label>Horizontal % <input name="x" type="number" defaultValue="50" min="0" max="100" required /></label>
      <label>Vertical % <input name="y" type="number" defaultValue="50" min="0" max="100" required /></label>
    </div>
    {preview&&<Image src={preview.preview} unoptimized alt="Proposed illustration crop" width={256} height={256} />}
    <button className="underline" disabled={busy}>{preview?"Confirm illustration replacement":"Preview crop"}</button>
    <p role="status">{message}</p>
  </form>;
}
