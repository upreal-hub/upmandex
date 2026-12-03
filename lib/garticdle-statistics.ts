import { dailyWindow, type Match } from "./garticdle";
import { prisma } from "@/lib/prisma";

const tile: Record<Match, number> = {different:0,partial:1,exact:2,unknown:3};
const previousDay = (date: string) => new Date(Date.parse(date) - 86_400_000).toISOString().slice(0,10);

export function dailyStreak(dates: Set<string>, today: string) {
  let day = dates.has(today) ? today : previousDay(today);
  let count = 0;
  while (dates.has(day)) { count++; day = previousDay(day); }
  return count;
}

export async function statistics(user: string, today: string) {
  const wins = await prisma.$queryRaw<{date:string;mode:"classic"|"pixel";attempts:number;elapsedMs:number;guesses:{correct:boolean;cells?:{match:Match}[]}[]}[]>`
    SELECT date,mode,attempts,"elapsedMs",guesses FROM "GarticdleRun"
    WHERE player=${user} AND "wonAt" IS NOT NULL AND date <= ${today} ORDER BY date DESC,mode`;
  return {
    modes: Object.fromEntries((["classic","pixel"] as const).map(mode=>{
      const games=wins.filter(win=>win.mode===mode);
      return [mode,{wins:games.length, streak:dailyStreak(new Set(games.map(game=>game.date)),today),
        average:games.length?games.reduce((sum,game)=>sum+game.attempts,0)/games.length:null}];
    })),
    history:wins.slice(0,100).map(win=>({mode:win.mode==="classic"?"Classic":"Pixel",
      daily:dailyWindow(Date.parse(win.date+"T12:00:00Z")).number,
      seconds:win.elapsedMs/1000,
      rows:win.guesses.map(guess=>win.mode==="pixel"?[guess.correct?2:0]:(guess.cells??[]).map(cell=>tile[cell.match]??3)),
    })),
  };
}
