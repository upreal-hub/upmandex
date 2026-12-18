import { NextRequest, NextResponse } from "next/server";
import { garticPlayer, sameOrigin } from "@/lib/garticdle-access";
import { statistics } from "@/lib/garticdle-statistics";
import { dailyWindow, previousDate } from "@/lib/garticdle";
import { leaderboard, readRun } from "@/lib/garticdle-dailies";
import { fieldKeys, type Field } from "@/lib/garticdle-fields";
import { normalize } from "@/lib/garticdle-search";
import { listOCs, removeOC, saveOC } from "@/lib/garticdle-store";
import { saveOwnedPicture } from "@/lib/garticdle-picture-review";
import { readOCForm } from "@/lib/garticdle-submission";

const respond = (value:object,status=200) => NextResponse.json(value,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request:NextRequest) {
  const params=request.nextUrl.searchParams;
  const view=params.get("view");
  if (view === "stats") {
    const player=await garticPlayer(request);
    if (!player) return respond({error:"Sign in with Twitch to view your statistics."},401);
    return respond({player:{name:player.name,avatar:player.avatar},...await statistics(player.id,dailyWindow(Date.now()).date)});
  }
  if (view === "mine") {
    const player=await garticPlayer(request);
    if (!player) return respond({error:"Sign in with Twitch to manage your OCs."},401);
    return respond({entries:await listOCs(player.id)});
  }
  if (view === "board" || view === "progress") {
    const player=await garticPlayer(request);
    const window=dailyWindow(Date.now());
    if (view === "progress") {
      const runs=player ? await Promise.all([readRun(window.date,"classic",player.id),readRun(window.date,"pixel",player.id)]) : [];
      return respond({...window,classic:progress(runs[0]),pixel:progress(runs[1])});
    }
    const mode=params.get("mode")==="pixel"?"pixel":"classic";
    const board=await leaderboard(window.date,mode,player?.id);
    if (!board.rows.length) {
      const previous=previousDate(window.date);
      const final=await leaderboard(previous,mode,player?.id);
      if (final.rows.length) return respond({...window,...final,previous});
    }
    return respond({...window,...board});
  }
  const active=(await listOCs()).filter(oc=>oc.active);
  const id=params.get("id");
  if (id) {
    const entry=active.find(oc=>oc.id===id);
    return entry ? respond({entry}) : respond({error:"OC not found."},404);
  }
  const q=normalize((params.get("q")??"").slice(0,100));
  const field=params.get("field") as Field;
  const value=normalize((params.get("value")??"").slice(0,100));
  const filtered=active.filter(oc=>(!q||normalize(oc.name+" "+oc.creator).includes(q))
    && (!fieldKeys.includes(field)||!value||oc.clues[field]?.some(v=>normalize(v)===value)));
  const page=Math.min(10000,Math.max(1,Math.trunc(Number(params.get("page"))||1)));
  const filters=Object.fromEntries(fieldKeys.map(key=>[key,[...new Set(active.flatMap(oc=>oc.clues[key]??[]))].sort()]));
  return respond({entries:filtered.slice((page-1)*24,page*24),total:active.length,matched:filtered.length,filters,page});
}

function progress(run?:Awaited<ReturnType<typeof readRun>>) {
  return {attempts:run?.guesses.length??0,solved:!!run?.wonAt};
}

export async function POST(request:NextRequest) {
  if (!sameOrigin(request)) return respond({error:"Invalid origin."},403);
  const player=await garticPlayer(request);
  if (!player) return respond({error:"Sign in with Twitch to manage your OCs."},401);
  if (Number(request.headers.get("content-length"))>4_300_000) return respond({error:"Image is too large."},413);
  const form=await request.formData().catch(()=>null);
  const id=String(form?.get("id")??"");
  if (!form||!/^[A-Za-z0-9_-]{1,24}$/.test(id)) return respond({error:"Invalid OC."},400);
  if (form.get("intent")==="delete") {
    return await removeOC(id,player.id) ? respond({ok:true}) : respond({error:"OC not found."},404);
  }
  if (form.has("intent")) return respond({error:"Invalid action."},400);
  let parsed;
  try { parsed=await readOCForm(form,false,true); }
  catch(error) { return respond({error:(error as Error).message},400); }
  if (form.get("pictureRights")!=="confirmed") {
    return respond({error:"Confirm that you own the illustration or have permission to publish it."},400);
  }
  const own=(await listOCs(player.id)).find(entry=>entry.id===id);
  if (!own) return respond({error:"OC not found."},404);
  if (!own.hasPortrait && !parsed.picture) return respond({error:"A portrait is required."},400);
  try {
    if(parsed.picture){
      const status=await saveOwnedPicture(id,player.id,parsed.input,parsed.picture);
      return status ? respond({ok:true,status}) : respond({error:"OC not found."},404);
    }
    return await saveOC(id,parsed.input,parsed.picture,player.id) ? respond({ok:true}) : respond({error:"OC not found."},404);
  } catch(error) {
    if ((error as {meta?:{code?:string}}).meta?.code==="23505") return respond({error:"This OC already exists for that creator."},409);
    throw error;
  }
}
