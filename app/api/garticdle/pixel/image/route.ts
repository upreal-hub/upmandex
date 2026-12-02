import { NextRequest } from "next/server";
import sharp from "sharp";
import { dailyWindow } from "@/lib/garticdle";
import { pixelPicture, pixelSizes, pixelStage, readRun } from "@/lib/garticdle-dailies";
import { pixelPlayer } from "@/lib/garticdle-pixel-access";

export async function GET(request:NextRequest) {
  const {date}=dailyWindow(Date.now());
  if (request.nextUrl.searchParams.get("day")!==date) return new Response(null,{status:404});
  const identity=await pixelPlayer(request);
  if (!identity.player) return new Response(null,{status:404});
  const picture=await pixelPicture(date);
  if (!picture) return new Response(null,{status:404});
  const run=await readRun(date,"pixel",identity.player.id);
  const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
  if (run?.wonAt) return new Response(new Uint8Array(picture.picture),{headers:{...headers,"Content-Type":picture.pictureType}});
  try {
    const size=pixelSizes[pixelStage(run?.guesses.length??0)];
    const miniature=await sharp(picture.picture,{limitInputPixels:20_000_000}).rotate()
      .resize(size,size,{fit:"contain",background:"#261e48"}).png().toBuffer();
    const render=await sharp(miniature).resize(432,432,{kernel:"nearest"}).png().toBuffer();
    return new Response(new Uint8Array(render),{headers:{...headers,"Content-Type":"image/png"}});
  } catch {return new Response(null,{status:404});}
}
