import { NextRequest } from "next/server";
import { getPicture, publicPictureVersion, getVersionedPublicPicture } from "@/lib/garticdle-store";
import { catalogueAdmin, garticPlayer } from "@/lib/garticdle-access";
import { cachedImageVariant, immutableCache, imageVariant, optimizeImage } from "@/lib/image-variants";
import { isSitePrivate } from "@/lib/site-publication";

const protectedHeaders={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
export async function GET(request:NextRequest) {
  const id=request.nextUrl.searchParams.get("id")??"";
  if(!/^[A-Za-z0-9_-]{1,24}$/.test(id))return new Response(null,{status:404,headers:protectedHeaders});
  const variant=imageVariant(request.nextUrl.searchParams.get("size"));
  if(variant){
    const current=await publicPictureVersion(id);
    if(current){
      // No shared CDN cache. Only the browser may retain bytes: for as long as it likes when the URL
      // carries the current row version (any OC update changes it), otherwise revalidated before reuse.
      const restricted=await isSitePrivate();
      const etag='"garticdle-v1-'+current.version+'-'+variant+'"';
      const versioned=request.nextUrl.searchParams.get("v")===current.rev;
      const headers=restricted?protectedHeaders:{...protectedHeaders,"Cache-Control":versioned?immutableCache:"private, no-cache, must-revalidate",ETag:etag};
      if(!restricted&&request.headers.get("if-none-match")===etag)return new Response(null,{status:304,headers});
      const key="garticdle:"+id+":"+current.version+":"+variant;
      const picture=await cachedImageVariant(key,async()=>{
        const row=await getVersionedPublicPicture(id,current.version);
        return row?optimizeImage({bytes:row.picture,type:row.pictureType},variant):null;
      });
      if(picture)return new Response(new Uint8Array(picture.bytes),{headers:{...headers,"Content-Type":picture.type}});
      // Image changed between the two reads; do not serve a stale revision.
      return new Response(null,{status:404,headers:protectedHeaders});
    }
  }
  const picture=await getPicture(id,false)
    ?? await getPicture(id,await catalogueAdmin(request),(await garticPlayer(request))?.id);
  if(!picture)return new Response(null,{status:404,headers:protectedHeaders});
  const result=variant?await optimizeImage({bytes:picture.picture,type:picture.pictureType},variant):{bytes:picture.picture,type:picture.pictureType};
  return new Response(new Uint8Array(result.bytes),{headers:{...protectedHeaders,"Content-Type":result.type}});
}
