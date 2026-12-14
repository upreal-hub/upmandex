import { isVersionedArtworkPath, streamUpmanImage } from "./stream-media-path";
import { managedArtFile } from "./upman-art-policy";

const legacyBlob = "e4pburhj5wrv8agh.public.blob.vercel-storage.com";

export function obsSpriteUrl(image: string, submission: {id:string;status:string}|null) {
  if (image.toLowerCase() === "/upmans/"+managedArtFile || (submission && submission.status !== "APPROVED")) return null;
  if (/^\/upmans\/[a-z0-9_-]+\.png$/i.test(image)) return image;
  if (isVersionedArtworkPath(image)) return streamUpmanImage(image);
  if (submission && image === "/api/submission-media/"+submission.id) return streamUpmanImage(image);
  try {
    const url=new URL(image);
    const allowedPath=/^\/upmans\/[a-z0-9_-]+\.png$/i.test(url.pathname)
      || (submission && /^\/upman-submissions\/[a-z0-9]+\/[a-z0-9-]+\.png$/i.test(url.pathname));
    if(url.protocol==="https:"&&url.hostname===legacyBlob&&allowedPath&&!url.search&&!url.hash&&!url.username&&!url.password&&!url.port){
      return url.href;
    }
  } catch { /* Unsupported image reference. */ }
  return null;
}
