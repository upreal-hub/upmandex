/** Site-only image sizing; do not use for OBS, editors, downloads or original assets. */
export function upmanDisplayImage(image:string,size:"thumb"|"portrait"="thumb"){
  if(/^\/api\/(?:submission-media\/[a-z0-9]+|upman-art\/revision-[a-f0-9]{64})$/i.test(image))return image+"?size="+size;
  // UPMAN_ART_VERSION hashes public/upmans at build time, so changed static art gets a new URL.
  if(/^\/upmans\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(image))return "/api/upman-art/"+encodeURIComponent(image.slice(8))+"?size="+size+(process.env.UPMAN_ART_VERSION?"&v="+process.env.UPMAN_ART_VERSION:"");
  // Admin-uploaded art lives in public Blob storage at full resolution (up to ~8000px).
  if(/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/(?:upmans|upman-submissions)\/[^?#]+$/i.test(image))return "/api/upman-art/blob?src="+encodeURIComponent(image)+"&size="+size;
  return image;
}
