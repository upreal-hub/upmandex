import "server-only";
import { prisma } from "@/lib/prisma";
import { dailyWindow, nextDailyAnswer, type Attempt, type Choice } from "./garticdle";
import { getDaily, listOCs, getPicture } from "./garticdle-store";
import type { Entry } from "./garticdle-fields";

export type Mode = "classic" | "pixel";
export type Player = { id: string; name: string; avatar: string | null };
export type Guess = Attempt | { choice: Choice; correct: boolean };
type Run = { guesses: Guess[]; wonAt: Date | null; elapsedMs: number | null };
export const pixelSizes = [6, 9, 13, 18, 24, 32, 40, 48] as const;
export const pixelStage = (attempts: number) => Math.min(pixelSizes.length - 1, Math.max(0, attempts));

export async function pixelDay(date: string, secret: string) {
  const active = (await listOCs()).filter(oc => oc.active);
  let [day] = await prisma.$queryRaw<{entry:Entry}[]>`SELECT entry FROM "GarticdlePixelDay" WHERE date=${date}`;
  if (!day) {
    const eligible = active.filter(oc => oc.hasPortrait);
    if (!eligible.length) return { active, target: undefined, paused: false };
    const classic = await getDaily(date, secret, false);
    const alternate = eligible.filter(oc => oc.id !== classic.answer?.id);
    const pool = alternate.length ? alternate : eligible;
    const history = await prisma.$queryRaw<{id:string}[]>`
      SELECT entry->>'id' AS id FROM "GarticdlePixelDay" WHERE date<${date} ORDER BY date DESC LIMIT 1000`;
    const target = nextDailyAnswer(date, secret+":pixel", pool, history.map(x => x.id));
    if (!target) return { active, target: undefined, paused: false };
    const picture = await getPicture(target.id, false);
    if (!picture) return { active, target: undefined, paused: false };
    await prisma.$executeRaw`INSERT INTO "GarticdlePixelDay" (date,entry,picture,"pictureType")
      VALUES (${date},${JSON.stringify(target)}::jsonb,${Buffer.from(picture.picture)},${picture.pictureType})
      ON CONFLICT (date) DO NOTHING`;
    [day] = await prisma.$queryRaw<{entry:Entry}[]>`SELECT entry FROM "GarticdlePixelDay" WHERE date=${date}`;
  }
  const enabled = active.some(oc => oc.id === day.entry.id);
  return { active, target: enabled ? day.entry : undefined, paused: !enabled };
}

export async function pixelPicture(date: string) {
  const [row] = await prisma.$queryRaw<{picture:Uint8Array; pictureType:string}[]>`
    SELECT d.picture,d."pictureType" FROM "GarticdlePixelDay" d
    JOIN "GarticdleOC" o ON o.id=d.entry->>'id'
    WHERE d.date=${date} AND o.active AND NOT o.deleted`;
  return row;
}

export async function readRun(date: string, mode: Mode, player: string) {
  const [run] = await prisma.$queryRaw<Run[]>`
    SELECT guesses,"wonAt","elapsedMs" FROM "GarticdleRun" WHERE date=${date} AND mode=${mode} AND player=${player}`;
  return run;
}

export async function recordGuess(date: string, mode: Mode, player: Player, guess: Guess, ranked = true, legacy: Guess[] = []) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO "GarticdleRun" (date,mode,player,name,avatar,ranked,guesses)
      VALUES (${date},${mode},${player.id},${player.name},${player.avatar},${ranked},${JSON.stringify(legacy)}::jsonb) ON CONFLICT DO NOTHING`;
    const [run] = await tx.$queryRaw<(Run & {startedAt:Date|null})[]>`
      SELECT guesses,"wonAt","elapsedMs","startedAt" FROM "GarticdleRun"
      WHERE date=${date} AND mode=${mode} AND player=${player.id} FOR UPDATE`;
    if (run.wonAt) return { error:"finished" } as const;
    if (run.guesses.some(previous => previous.choice.id === guess.choice.id)) return { error:"duplicate" } as const;
    const [{now}] = await tx.$queryRaw<{now:Date}[]>`SELECT clock_timestamp() AS now`;
    if (dailyWindow(now.getTime()).date !== date) return {error:"new-day"} as const;
    const started = run.startedAt ?? now;
    const guesses = [...run.guesses,guess];
    const elapsedMs = guess.correct ? Math.max(0, now.getTime() - started.getTime()) : null;
    await tx.$executeRaw`UPDATE "GarticdleRun" SET guesses=${JSON.stringify(guesses)}::jsonb,
      "startedAt"=${started}, "wonAt"=${guess.correct?now:null}, attempts=${guesses.length}, "elapsedMs"=${elapsedMs}
      WHERE date=${date} AND mode=${mode} AND player=${player.id}`;
    return { guesses, elapsedMs };
  });
}

export async function leaderboard(date:string, mode:Mode, viewer?:string) {
  const rows = await prisma.$queryRaw<{position:number;name:string;avatar:string|null;attempts:number;elapsedMs:number;you:boolean}[]>`
    WITH ordered AS (
      SELECT player,name,avatar,attempts,"elapsedMs",
        row_number() OVER (ORDER BY attempts,"elapsedMs","wonAt",player)::int AS position
      FROM "GarticdleRun" WHERE date=${date} AND mode=${mode} AND ranked AND "wonAt" IS NOT NULL
    )
    SELECT position,name,avatar,attempts,"elapsedMs",COALESCE(player=${viewer??null},false) AS you
    FROM ordered WHERE position <= 100 OR player=${viewer??null} ORDER BY position`;
  return { rows: rows.filter(row => row.position <= 100), personal:rows.find(row=>row.you)??null };
}
