import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { clearDiscordAttempt, discordLinkOwner, discordOAuthConfig, DISCORD_SETTINGS,
  hashDiscordState, STATE_COOKIE, STATE_SECONDS } from "@/lib/discord-link";

export async function POST(request: Request) {
  const config = discordOAuthConfig();
  if (!config || process.env.UPMANDEX_MEW_RUNTIME_ENABLED === "1") {
    return new Response("Discord linking is unavailable.", { status: 503 });
  }
  if (request.headers.get("origin") !== config.origin) return new Response("Forbidden", { status: 403 });
  const owner = discordLinkOwner(await auth());
  if (!owner) return new Response("Sign in with Twitch first.", { status: 401 });

  const destination = new URL(DISCORD_SETTINGS, config.origin);
  const cookie = { httpOnly: true, secure: config.secure, sameSite: "lax" as const, path: "/api/discord/link" };
  try {
    const form = await request.formData();
    const action = form.get("intent");
    if (action === "disconnect") {
      await prisma.user.updateMany({ where: owner, data: { discordUserId: null, discordLinkedSince: null, discordLinkedPersonId: null, ...clearDiscordAttempt } });
      destination.searchParams.set("status", "disconnected");
      const response = NextResponse.redirect(destination, 303);
      response.cookies.set(STATE_COOKIE, "", { ...cookie, maxAge: 0 });
      return response;
    }
    if (action !== "connect") return new Response("Invalid request", { status: 400 });
    const state = randomBytes(32).toString("base64url");
    const attempt = await prisma.user.updateMany({
      where: { ...owner, discordUserId: null },
      data: { discordLinkState: hashDiscordState(state), discordLinkExpiresAt: new Date(Date.now() + STATE_SECONDS * 1000) },
    });
    if (!attempt.count) {
      destination.searchParams.set("status", "already-linked");
      return NextResponse.redirect(destination, 303);
    }
    const authorization = new URL("https://discord.com/oauth2/authorize");
    authorization.search = new URLSearchParams({ client_id: config.id, redirect_uri: config.redirect,
      response_type: "code", scope: "identify", state, prompt: "consent" }).toString();
    const response = NextResponse.redirect(authorization, 303);
    response.cookies.set(STATE_COOKIE, state, { ...cookie, maxAge: STATE_SECONDS });
    return response;
  } catch {
    destination.searchParams.set("status", "unavailable");
    return NextResponse.redirect(destination, 303);
  }
}
