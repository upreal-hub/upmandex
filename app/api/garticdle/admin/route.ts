import { NextRequest, NextResponse } from "next/server";
import { catalogueAdmin, localCookie, localKey, localTicket, sameOrigin, sameSecret } from "@/lib/garticdle-access";
import { readOCForm } from "@/lib/garticdle-submission";
import { listOCs, removeOC, saveOC } from "@/lib/garticdle-store";

function response(value: object, status = 200) {
  return NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(request:NextRequest) {
  const local=!!localKey(request);
  if (!await catalogueAdmin(request)) return response({local,admin:false},403);
  return response({local,admin:true,entries:await listOCs()});
}
export async function POST(request:NextRequest) {
  if (!sameOrigin(request)) return response({error:"Invalid origin."},403);
  const local=localKey(request);
  if (request.headers.get("content-type")?.startsWith("application/json") && local) {
    const data=await request.json().catch(()=>null);
    if (typeof data?.key!=="string" || !sameSecret(data.key,local)) return response({error:"Invalid local key."},403);
    const result=response({ok:true});
    result.cookies.set(localCookie,localTicket(local),{httpOnly:true,sameSite:"strict",path:"/api/garticdle",maxAge:86400});
    return result;
  }
  if (!await catalogueAdmin(request)) return response({error:"ADMIN access required."},403);
  if (Number(request.headers.get("content-length")) > 4_300_000) return response({error:"Image is too large."},413);
  const form=await request.formData().catch(()=>null);
  if (!form) return response({error:"Invalid form."},400);
  const str=(name:string)=>String(form.get(name)??"").trim();
  const id=str("id");
  if (id && !/^[A-Za-z0-9_-]{1,24}$/.test(id)) return response({error:"Invalid OC."},400);
  if (str("intent")==="delete") return await removeOC(id) ? response({ok:true}) : response({error:"OC not found."},404);
  let parsed;
  try { parsed=await readOCForm(form,str("active")==="true"); }
  catch(error) { return response({error:(error as Error).message},400); }
  return await saveOC(id||null,parsed.input,parsed.picture)
    ? response({ok:true}) : response({error:"OC not found."},404);
}
