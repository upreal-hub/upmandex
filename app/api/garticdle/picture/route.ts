import { NextRequest } from "next/server";
import { getPicture } from "@/lib/garticdle-store";
import { catalogueAdmin, garticPlayer } from "@/lib/garticdle-access";

export async function GET(request:NextRequest) {
  const id=request.nextUrl.searchParams.get("id")??"";
  if(!/^[A-Za-z0-9_-]{1,24}$/.test(id))return new Response(null,{status:404});
  const picture=await getPicture(id,false)
    ?? await getPicture(id,await catalogueAdmin(request),(await garticPlayer(request))?.id);
  if(!picture)return new Response(null,{status:404});
  return new Response(new Uint8Array(picture.picture),{headers:{
    "Content-Type":picture.pictureType,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",
  }});
}
