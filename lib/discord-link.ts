import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";

export const DISCORD_SETTINGS = "/profile/discord";
export const STATE_COOKIE = "upmandex-discord-link";
export const STATE_SECONDS = 600;
export const isDiscordId = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9]\d{16,19}$/.test(value);
export const hashDiscordState = (value: string) => createHash("sha256").update(value).digest("hex");

export function hasVerifiedDiscordPerson<T extends { id: string }>(
  linked: { person: T | null; discordLinkedPersonId: string | null; discordLinkedSince: Date | null } | null,
): linked is { person: T; discordLinkedPersonId: string; discordLinkedSince: Date } {
  return Boolean(linked?.person && linked.discordLinkedSince && linked.discordLinkedPersonId === linked.person.id);
}

export function matchesSecret(expected: string | undefined, provided: string | undefined) {
  return Boolean(expected && expected.length >= 32 && provided &&
    timingSafeEqual(Buffer.from(hashDiscordState(expected), "hex"), Buffer.from(hashDiscordState(provided), "hex")));
}

export function discordOAuthConfig() {
  const { DISCORD_CLIENT_ID: id, DISCORD_CLIENT_SECRET: secret, DISCORD_REDIRECT_URI: redirect } = process.env;
  if (!isDiscordId(id) || !secret || !redirect) return null;
  try {
    const url = new URL(redirect);
    if (url.pathname !== "/api/discord/link/callback" || url.search || url.hash || url.username || url.password) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return null;
    return { id, secret, redirect: url.href, origin: url.origin, secure: url.protocol === "https:" };
  } catch {
    return null;
  }
}

export function discordLinkOwner(session: { user?: { twitchUserId?: string; personId?: string } } | null) {
  const twitchUserId = session?.user?.twitchUserId;
  const id = session?.user?.personId;
  return twitchUserId && /^[1-9]\d{0,29}$/.test(twitchUserId) && id
    ? { twitchUserId, person: { is: { id } } }
    : null;
}

export const clearDiscordAttempt = { discordLinkState: null, discordLinkExpiresAt: null };

export async function finishDiscordLink(
  tx: Pick<Prisma.TransactionClient, "user" | "person">,
  owner: NonNullable<ReturnType<typeof discordLinkOwner>>,
  state: string,
  discordUserId: string,
  now: Date,
) {
  const result = await tx.user.updateMany({
      where: { ...owner, discordUserId: null, discordLinkState: hashDiscordState(state), discordLinkExpiresAt: { gt: now } },
      data: { discordUserId, discordLinkedSince: now, discordLinkedPersonId: owner.person.is.id, ...clearDiscordAttempt },
  });
  if (result.count === 1) await tx.person.updateMany({
      where: { id: owner.person.is.id, firstDiscordLinkedAt: null },
      data: { firstDiscordLinkedAt: now },
  });
  return result.count === 1 ? "connected" : "expired";
}

export async function discordIdentity(config: NonNullable<ReturnType<typeof discordOAuthConfig>>, code: string) {
  const tokenResponse = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({ client_id: config.id, client_secret: config.secret,
      grant_type: "authorization_code", code, redirect_uri: config.redirect }),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!tokenResponse.ok) return null;
  const token = await tokenResponse.json();
  if (typeof token?.access_token !== "string" || String(token.token_type).toLowerCase() !== "bearer") return null;
  const identity = await fetch("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!identity.ok) return null;
  const body = await identity.json();
  return isDiscordId(body?.id) && body.bot !== true ? body.id : null;
}
