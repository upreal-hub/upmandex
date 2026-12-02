import "server-only";
import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { garticPlayer } from "./garticdle-access";

const cookie = "garticdle-pixel-guest";
export async function pixelPlayer(request: NextRequest, assign = false) {
  const account = await garticPlayer(request);
  if (account) return { player: account, ranked: true };
  const existing = request.cookies.get(cookie)?.value;
  const valid = existing && /^[A-Za-z0-9_-]{32}$/.test(existing) ? existing : undefined;
  const token = valid ?? (assign ? randomBytes(24).toString("base64url") : undefined);
  return { player: token ? { id:"guest:"+token, name:"Guest", avatar:null } : null, ranked:false, token:valid ? undefined : token };
}
export function attachPixelGuest(response:NextResponse, request:NextRequest, token?:string) {
  if (token) response.cookies.set(cookie, token, { httpOnly:true, sameSite:"strict", secure:request.nextUrl.protocol==="https:", path:"/api/garticdle/pixel", maxAge: 86400*7 });
  return response;
}
