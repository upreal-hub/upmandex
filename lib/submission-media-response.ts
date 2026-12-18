import { createHash } from "node:crypto";
import { cachedImageVariant, optimizeImage, revalidatedImage, type ImageVariant } from "./image-variants";
import { canReadSubmissionMedia } from "./site-publication-policy";

export type MediaContext = {
  image: string;
  access: Parameters<typeof canReadSubmissionMedia>[0];
};
type PrivateObject = { stream: ReadableStream<Uint8Array> } | null;
type Dependencies = {
  load: (id: string) => Promise<MediaContext | null>;
  readPrivate: (url: string) => Promise<PrivateObject>;
  readLegacyPublic: (url: string) => Promise<Response>;
};
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function submissionMediaResponse(id: string, deps: Dependencies, publicStreamOnly = false, variant:ImageVariant|null=null, ifNoneMatch:string|null=null) {
  if (!/^[a-z0-9]+$/i.test(id)) return new Response(null, { status: 404, headers });
  try {
    const context = await deps.load(id);
    if (!context || !(publicStreamOnly ? context.access.approvedPublic : canReadSubmissionMedia(context.access))) {
      return new Response(null, { status: 404, headers });
    }
    const optimized=async (response:Response)=>{
      if(!variant||publicStreamOnly||!response.ok||!response.body)return response;
      // Bounded read; an unexpectedly large legacy source retains the original stream.
      const clone=response.clone(),reader=clone.body!.getReader();
      const chunks:Uint8Array[]=[];let total=0;
      while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;
        if(total>8*1024*1024){void reader.cancel();return response;}chunks.push(value);}
      const bytes=Buffer.concat(chunks);void response.body.cancel();
      const input={bytes,type:"image/png"};
      const load=()=>optimizeImage(input,variant);
      const result=context.access.approvedPublic?await cachedImageVariant("submission:"+id+":"+createHash("sha256").update(bytes).digest("hex")+":"+variant,load):await load();
      // A submission's image is fixed when it is created, so its id names the content.
      if(result&&context.access.approvedPublic&&!context.access.privateSite)return revalidatedImage(result,ifNoneMatch,false,true);
      return result?new Response(new Uint8Array(result.bytes),{headers:{...headers,"Content-Type":result.type}}):new Response(bytes,{headers:{...headers,"Content-Type":"image/png"}});
    };
    const url = new URL(context.image);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash ||
        !url.pathname.startsWith("/upman-submissions/")) return new Response(null, { status: 404, headers });
    if (/^[a-z0-9-]+\.private\.blob\.vercel-storage\.com$/.test(url.hostname)) {
      const blob = await deps.readPrivate(context.image);
      return blob ? await optimized(new Response(blob.stream, { headers: { ...headers, "Content-Type": "image/png" } }))
        : new Response(null, { status: 404, headers });
    }
    // Compatibility only: existing public originals must still be migrated/revoked separately.
    if (/^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/.test(url.hostname)) {
      const legacy = await deps.readLegacyPublic(context.image);
      return legacy.ok ? await optimized(new Response(legacy.body, { headers: { ...headers, "Content-Type": "image/png" } }))
        : new Response(null, { status: 404, headers });
    }
    return new Response(null, { status: 404, headers });
  } catch { return new Response(null, { status: 503, headers }); }
}
