import {recordIntegrationError} from "@/lib/database-health";
import { obsSpriteUrl } from "@/lib/obs-sprite-source";
import { readPublicCatalogue } from "@/lib/public-catalog-cache";
import { PULL_RARITIES } from "@/lib/upman-rarity";

const headers={
  "Access-Control-Allow-Origin":"*",
  "Cache-Control":"no-store",
  "X-Content-Type-Options":"nosniff",
};

export async function GET() {
  try {
  const entries=(await readPublicCatalogue()).filter(row=>row.isPullable&&PULL_RARITIES.includes(row.rarity as (typeof PULL_RARITIES)[number])).sort((a,b)=>a.slug.localeCompare(b.slug));
  const sprites=entries.flatMap(({slug,image,sourceSubmission})=>{
    const url=obsSpriteUrl(image,sourceSubmission);
    return url?[{slug,image:url}]:[];
  });
  return Response.json({sprites},{headers});
  }catch{recordIntegrationError("obsCatalogue");return Response.json({error:"Catalogue unavailable"},{status:503,headers});}
}
