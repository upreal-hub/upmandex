import { NextRequest, NextResponse } from "next/server";
import { sameOrigin } from "@/lib/garticdle-access";
import { pixelDay, readRun, recordGuess } from "@/lib/garticdle-dailies";
import { attachPixelGuest, pixelPlayer } from "@/lib/garticdle-pixel-access";
import { choice, dailyWindow, type Choice } from "@/lib/garticdle";

const headers = {"Cache-Control":"private, no-store"};
const publicChoice = ({id,name,creator}:Choice) => ({id,name,creator});
async function load(request:NextRequest) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const window = dailyWindow(Date.now());
  const identity = await pixelPlayer(request,true);
  const day = await pixelDay(window.date,secret);
  const run = identity.player ? await readRun(window.date,"pixel",identity.player.id) : undefined;
  return {window, identity, day, run};
}
function output(current: NonNullable<Awaited<ReturnType<typeof load>>>, request:NextRequest) {
  const {day,run,window,identity} = current;
  const result = NextResponse.json({
    ...window, choices:day.active.map(publicChoice), attempts:run?.guesses ?? [],
    // Current entry (crop and row version) for the solved card; the stored daily snapshot may be older.
    answer:run?.wonAt && day.target ? choice(day.active.find(oc=>oc.id===day.target!.id) ?? day.target) : null,
    paused:day.paused, elapsedMs:run?.elapsedMs ?? null, hasImage:!!day.target,
  },{headers});
  return attachPixelGuest(result,request,identity.token);
}
export async function GET(request:NextRequest) {
  const current=await load(request);
  return current ? output(current,request) : NextResponse.json({error:"Pixel Daily unavailable."},{status:503,headers});
}
export async function POST(request:NextRequest) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";",1)[0]?.trim().toLowerCase() !== "application/json") {
    return NextResponse.json({error:"Invalid request."},{status:403,headers});
  }
  const current=await load(request);
  if (!current) return NextResponse.json({error:"Pixel Daily unavailable."},{status:503,headers});
  const input=await request.json().catch(()=>null);
  const {window,day,identity,run}=current;
  if (input?.date !== window.date || !day.target || !identity.player || run?.wonAt) {
    return NextResponse.json({error:"This Daily is no longer accepting guesses."},{status:409,headers});
  }
  const guess=day.active.find(oc=>oc.id===input?.id);
  if (!guess) return NextResponse.json({error:"Choose an OC from the list."},{status:400,headers});
  const correct=guess.id===day.target.id;
  const result=await recordGuess(window.date,"pixel",identity.player,{choice:publicChoice(guess),correct},identity.ranked);
  if ("error" in result) return NextResponse.json({error:result.error==="duplicate"?"You already guessed this OC.":"This Daily is closed."},{status:409,headers});
  return output({...current,run:{guesses:result.guesses,elapsedMs:result.elapsedMs,wonAt:correct?new Date():null}},request);
}
