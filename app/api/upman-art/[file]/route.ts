import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { isSitePrivate } from "@/lib/site-publication";
import { mayReadProtectedArt } from "@/lib/upman-art-access";
import { managedArtFile } from "@/lib/upman-art-policy";
import { prisma } from "@/lib/prisma";
import { isPrivateSiteMember } from "@/lib/private-site-access";
import { cachedImageVariant, imageVariant, optimizeImage, revalidatedImage, type ImageVariant } from "@/lib/image-variants";
import { isClassicCollectionUpman } from "@/lib/classic-collection";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const response=(value:{bytes:Uint8Array;type:string},head=false)=>new Response(head?null:new Uint8Array(value.bytes),{headers:{...headers,"Content-Type":value.type,"Content-Length":String(value.bytes.length)}});
async function respond(file:string,head=false,stream=false,variant:ImageVariant|null=null,ifNoneMatch:string|null=null,src:string|null=null,version:string|null=null) {
  try {
    // Public art is revalidated by the browser; protected or private-site art is never retained.
    // immutable: the URL itself names the content (random-suffix Blob, revision hash, or this build's art version).
    const send=(value:{bytes:Uint8Array;type:string},shared:boolean,immutable=false)=>shared?revalidatedImage(value,ifNoneMatch,head,immutable):response(value,head);
    if(file==="blob"&&variant&&src){
      let url:URL;try{url=new URL(src);}catch{return new Response(null,{status:404,headers});}
      if(url.protocol!=="https:"||url.username||url.password||url.port||url.search||url.hash||
        !/^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(url.hostname)||!/^\/(?:upmans|upman-submissions)\//.test(url.pathname))return new Response(null,{status:404,headers});
      // Only exact Upman images are resized: this is not an open image proxy.
      const rows=await prisma.upman.findMany({where:{image:src},select:{dexVisibility:true,rarity:true}});
      if(!rows.length)return new Response(null,{status:404,headers});
      const restricted=await isSitePrivate();
      const protectedArt=rows.some(row=>row.dexVisibility!=="PUBLIC"||row.rarity==="Secret");
      if(protectedArt||restricted){
        const id=(await auth())?.user?.twitchUserId;
        if((restricted&&!isPrivateSiteMember(id))||(protectedArt&&!await mayReadProtectedArt(src,restricted,id)))
          return new Response(null,{status:404,headers});
      }
      const load=async()=>{
        const source=await fetch(src,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
        if(!source.ok||Number(source.headers.get("content-length")??0)>32*1024*1024)return null;
        const bytes=new Uint8Array(await source.arrayBuffer());
        return optimizeImage({bytes,type:source.headers.get("content-type")?.startsWith("image/")?source.headers.get("content-type")!:"image/png"},variant);
      };
      const value=protectedArt?await load():await cachedImageVariant("blob-upman:"+src+":"+variant,load);
      return value?send(value,!protectedArt&&!restricted,true):new Response(null,{status:404,headers});
    }
    if (/^revision-[a-f0-9]{64}$/.test(file)) {
      const image="/api/upman-art/"+file;
      const rows=await prisma.upman.findMany({where:{image},select:{dexVisibility:true,rarity:true,isPullable:true}});
      if(!rows.length)return new Response(null,{status:404,headers});
      const restricted=await isSitePrivate();
      const protectedArt=rows.some(row=>row.dexVisibility!=="PUBLIC"||row.rarity==="Secret");
      const streamAllowed=stream&&rows.every(isClassicCollectionUpman);
      if(protectedArt||(restricted&&!streamAllowed)){
        const id=(await auth())?.user?.twitchUserId;
        if((restricted&&!isPrivateSiteMember(id))||(protectedArt&&!await mayReadProtectedArt(image,restricted,id)))
          return new Response(null,{status:404,headers});
      }
      const load=async()=>{
        const revision=await prisma.adminUpmanArtwork.findUnique({where:{id:file.slice(9)},select:{rendered:true}});
        if(!revision)return null;
        const value={bytes:revision.rendered,type:"image/png"};
        return variant?optimizeImage(value,variant):value;
      };
      const value=variant&&!protectedArt?await cachedImageVariant("upman-revision:"+file+":"+variant,load):await load();
      return value?send(value,!protectedArt&&!restricted,true):new Response(null,{status:404,headers});
    }
    if(variant&&file!==managedArtFile&&/^[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp)$/.test(file)){
      const image="/upmans/"+file;
      const entries=await prisma.upman.findMany({where:{image:{equals:image,mode:"insensitive"}},select:{image:true,dexVisibility:true,rarity:true}});
      if(!entries.length||!entries.some(row=>row.image===image))return new Response(null,{status:404,headers});
      const protectedArt=entries.find(row=>row.dexVisibility!=="PUBLIC"||row.rarity==="Secret");
      const restricted=await isSitePrivate();
      if(restricted||protectedArt){
        const id=(await auth())?.user?.twitchUserId;
        if((restricted&&!isPrivateSiteMember(id))||(protectedArt&&!await mayReadProtectedArt(protectedArt.image,restricted,id)))
          return new Response(null,{status:404,headers});
      }
      const load=async()=>{
        const bytes=await readFile(path.join(process.cwd(),"public","upmans",file));
        return optimizeImage({bytes,type:file.endsWith(".webp")?"image/webp":/\.jpe?g$/i.test(file)?"image/jpeg":"image/png"},variant);
      };
      const value=protectedArt?await load():await cachedImageVariant("static-upman:"+file+":"+variant,load);
      return value?send(value,!protectedArt&&!restricted,!!version&&version===process.env.UPMAN_ART_VERSION):new Response(null,{status:404,headers});
    }
    if(file!==managedArtFile)return new Response(null,{status:404,headers});
    const session=await auth();
    if(!await mayReadProtectedArt("/upmans/"+file,await isSitePrivate(),session?.user?.twitchUserId))return new Response(null,{status:404,headers});
    const bytes=await readFile(path.join(process.cwd(),"private","upman-art",managedArtFile));
    return new Response(head?null:new Uint8Array(bytes),{headers:{...headers,"Content-Type":"image/png","Content-Length":String(bytes.length)}});
  } catch {return new Response(null,{status:503,headers});}
}

export async function GET(request:Request,{params}:{params:Promise<{file:string}>}) {
  const url=new URL(request.url);return respond((await params).file,false,url.search==="?stream=1",imageVariant(url.searchParams.get("size")),request.headers.get("if-none-match"),url.searchParams.get("src"),url.searchParams.get("v"));
}
export async function HEAD(request:Request,{params}:{params:Promise<{file:string}>}) {
  const url=new URL(request.url);return respond((await params).file,true,url.search==="?stream=1",imageVariant(url.searchParams.get("size")),request.headers.get("if-none-match"),url.searchParams.get("src"),url.searchParams.get("v"));
}
