import { NextRequest, NextResponse } from "next/server";
import { dailyState, dailyWindow, guessDaily, sealProgress } from "@/lib/garticdle";
import { localAdmin, sameOrigin } from "@/lib/garticdle-access";
import { getDaily } from "@/lib/garticdle-store";

const headers = { "Cache-Control": "private, no-store" };
const errors = {
  "new-day": "A new Daily has started.",
  finished: "You already solved this Daily.",
  invalid: "Choose an OC from the list.",
  duplicate: "You already guessed this OC.",
  paused: "Today's Daily is paused. Try again tomorrow.",
};

async function load(request: NextRequest) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return { error: "Daily unavailable.", status: 503 } as const;
  const now = Date.now();
  const window = dailyWindow(now);
  const practice = request.nextUrl.searchParams.get("practice");
  if (practice && (!localAdmin(request) || !/^[A-Za-z0-9_-]{1,24}$/.test(practice))) {
    return { error: "Practice mode is unavailable.", status: 403 } as const;
  }
  const { roster, answer } = await getDaily(window.date, secret, !!practice);
  if (practice && !roster.some(character => character.id === practice)) {
    return { error: "Activate this OC before practicing.", status: 404 } as const;
  }
  const cookie = practice ? "garticdle-practice-progress" : "garticdle-v2-progress";
  const progress = request.cookies.get(cookie)?.value;
  return { secret, now, roster, answer, state: dailyState(now, secret, roster, progress, practice ?? undefined, answer), practice, cookie };
}

export async function GET(request: NextRequest) {
  const current = await load(request);
  return "error" in current
    ? NextResponse.json({error:current.error},{status:current.status,headers})
    : NextResponse.json(current.state,{headers});
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";",1)[0]?.trim().toLowerCase() !== "application/json") {
    return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  }
  const current = await load(request);
  if ("error" in current) return NextResponse.json({error:current.error},{status:current.status,headers});
  const input = await request.json().catch(() => null);
  const {state,practice,secret,roster,now,cookie,answer}=current;
  const result = practice && input?.reset === true ? [] : guessDaily(state, input?.date, input?.id);
  if (typeof result === "string") {
    return NextResponse.json({ error: errors[result], state }, { status: result === "invalid" ? 400 : 409, headers });
  }
  const progress = sealProgress(state.date + (practice ? ":"+practice : ""), result, secret);
  const response = NextResponse.json(dailyState(now, secret, roster, progress, practice ?? undefined, answer), { headers });
  response.cookies.set(cookie, progress, {
    httpOnly: true, sameSite: "strict", secure: request.nextUrl.protocol === "https:",
    path: "/api/garticdle", expires: new Date(state.endsAt),
  });
  return response;
}
