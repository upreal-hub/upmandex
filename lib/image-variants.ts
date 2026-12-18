import { createHash } from "node:crypto";
import sharp from "sharp";

export type ImageVariant="thumb"|"portrait";
export type OptimizedImage={bytes:Uint8Array;type:string};
export function imageVariant(value:string|null):ImageVariant|null {
  return value==="thumb"||value==="portrait"?value:null;
}
export async function optimizeImage(input:OptimizedImage,variant:ImageVariant):Promise<OptimizedImage>{
  try{
    const image=sharp(Buffer.from(input.bytes),{limitInputPixels:64_000_000});
    const meta=await image.metadata();
    // Keep animated source files and their original transparency/timing intact.
    if((meta.pages??1)>1)return input;
    const size=variant==="thumb"?512:1024;
    const bytes=await image.rotate().resize(size,size,{fit:"inside",withoutEnlargement:true}).webp({quality:87,alphaQuality:100}).toBuffer();
    return bytes.length<input.bytes.length?{bytes,type:"image/webp"}:input;
  }catch{return input;}
}

type Cached={value:OptimizedImage;expires:number};
const maxBytes=24*1024*1024;
const cache=new Map<string,Cached>();
const inflight=new Map<string,Promise<OptimizedImage|null>>();
let bytes=0;
// Callers must authorize against the current source before using this cache.
// Only immutable, content-versioned variants of public images are retained.
export async function cachedImageVariant(key:string,load:()=>Promise<OptimizedImage|null>){
  const hit=cache.get(key);
  if(hit){
    cache.delete(key);
    if(hit.expires>Date.now()){cache.set(key,hit);return hit.value;}
    bytes-=hit.value.bytes.length;
  }
  const pending=inflight.get(key);
  if(pending)return pending;
  const task=load().then(value=>{
    if(value&&value.bytes.length<=maxBytes){
      while((bytes+value.bytes.length>maxBytes||cache.size>=128)&&cache.size){
        const oldest=cache.keys().next().value!;
        bytes-=cache.get(oldest)!.value.bytes.length;cache.delete(oldest);
      }
      cache.set(key,{value,expires:Date.now()+10*60_000});bytes+=value.bytes.length;
    }
    return value;
  }).finally(()=>inflight.delete(key));
  inflight.set(key,task);
  return task;
}

// Browser-only (never a shared CDN copy). Content-versioned URLs are kept for a year; anything else is
// revalidated, so a later Secret/private change takes effect on the next request and unchanged art costs a 304.
export const immutableCache="private, max-age=31536000, immutable";
export function revalidatedImage(value:OptimizedImage,ifNoneMatch:string|null,head=false,immutable=false){
  const etag='"'+createHash("sha256").update(value.bytes).digest("base64url").slice(0,32)+'"';
  const headers={"Cache-Control":immutable?immutableCache:"private, no-cache","X-Content-Type-Options":"nosniff","Content-Type":value.type,ETag:etag};
  if(ifNoneMatch===etag)return new Response(null,{status:304,headers});
  return new Response(head?null:new Uint8Array(value.bytes),{headers:{...headers,"Content-Length":String(value.bytes.length)}});
}
