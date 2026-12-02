import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/authorization";

export const localCookie = "garticdle-local-admin";
const loopback = new Set(["127.0.0.1","localhost","[::1]"]);
export function localKey(request: NextRequest) {
  const key = process.env.GARTICDLE_LOCAL_KEY;
  if (process.env.VERCEL || process.env.CI || !key || key.length < 24) return;
  try {
    const host=new URL("http://" + (request.headers.get("host") ?? request.nextUrl.host)).hostname;
    if (loopback.has(host) && loopback.has(new URL(process.env.DATABASE_URL ?? "").hostname)) return key;
  } catch { /* Invalid fixture setup. */ }
}
export function localTicket(key: string) {
  return createHmac("sha256",key).update("garticdle-local-admin").digest("base64url");
}
export function sameSecret(left: string, right: string) {
  const a=Buffer.from(left), b=Buffer.from(right);
  return a.length===b.length && timingSafeEqual(a,b);
}
export function localAdmin(request: NextRequest) {
  const key=localKey(request);
  return !!key && sameSecret(request.cookies.get(localCookie)?.value ?? "",localTicket(key));
}
export async function catalogueAdmin(request: NextRequest) {
  return localAdmin(request) || (await requireAdmin()).ok;
}
export function sameOrigin(request: NextRequest) {
  const host=request.headers.get("host");
  const origin=host ? request.nextUrl.protocol+"//"+host : request.nextUrl.origin;
  const site=request.headers.get("sec-fetch-site");
  return request.headers.get("origin")===origin && (site===null || site==="same-origin");
}
