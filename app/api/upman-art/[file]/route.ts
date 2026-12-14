import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { isSitePrivate } from "@/lib/site-publication";
import { mayReadProtectedArt } from "@/lib/upman-art-access";
import { managedArtFile } from "@/lib/upman-art-policy";
import { prisma } from "@/lib/prisma";
import { isPrivateSiteMember } from "@/lib/private-site-access";
import { isClassicCollectionUpman } from "@/lib/classic-collection";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
async function respond(file:string,head=false,stream=false) {
  try {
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
      const revision=await prisma.adminUpmanArtwork.findUnique({where:{id:file.slice(9)},select:{rendered:true}});
      if(!revision)return new Response(null,{status:404,headers});
      return new Response(head?null:new Uint8Array(revision.rendered),{headers:{...headers,"Content-Type":"image/png",
        "Content-Length":String(revision.rendered.length)}});
    }
    if(file!==managedArtFile)return new Response(null,{status:404,headers});
    const session=await auth();
    if(!await mayReadProtectedArt("/upmans/"+file,await isSitePrivate(),session?.user?.twitchUserId))return new Response(null,{status:404,headers});
    const bytes=await readFile(path.join(process.cwd(),"private","upman-art",managedArtFile));
    return new Response(head?null:new Uint8Array(bytes),{headers:{...headers,"Content-Type":"image/png","Content-Length":String(bytes.length)}});
  } catch {return new Response(null,{status:503,headers});}
}

export async function GET(request:Request,{params}:{params:Promise<{file:string}>}) {
  return respond((await params).file,false,new URL(request.url).search==="?stream=1");
}
export async function HEAD(request:Request,{params}:{params:Promise<{file:string}>}) {
  return respond((await params).file,true,new URL(request.url).search==="?stream=1");
}
