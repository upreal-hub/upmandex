import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { clearDiscordAttempt, discordIdentity, discordLinkOwner, discordOAuthConfig, DISCORD_SETTINGS,
  finishDiscordLink, hashDiscordState, matchesSecret, STATE_COOKIE } from "@/lib/discord-link";

export async function GET(request: NextRequest) {
  const config = discordOAuthConfig();
  if (!config || process.env.UPMANDEX_MEW_RUNTIME_ENABLED === "1") {
    return new Response("Discord linking is unavailable.", { status: 503 });
  }
  const destination = new URL(DISCORD_SETTINGS, config.origin);
  function redirect(status: string) {
    destination.searchParams.set("status", status);
    const response = NextResponse.redirect(destination, 303);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(STATE_COOKIE, "", { path: "/api/discord/link", maxAge: 0, httpOnly: true, secure: config!.secure, sameSite: "lax" });
    return response;
  }

  const state = request.nextUrl.searchParams.get("state");
  if (!state || !/^[\w-]{43}$/.test(state) || !matchesSecret(request.cookies.get(STATE_COOKIE)?.value, state)) {
    // Keep a valid attempt intact if an unrelated or older callback is opened.
    destination.searchParams.set("status", "expired");
    return NextResponse.redirect(destination, 303);
  }
  try {
    const owner = discordLinkOwner(await auth());
    if (!owner) return redirect("sign-in");
    const where = { ...owner, discordUserId: null, discordLinkState: hashDiscordState(state), discordLinkExpiresAt: { gt: new Date() } };
    if (!await prisma.user.findFirst({ where, select: { id: true } })) return redirect("expired");
    const fail = async (status: string) => {
      await prisma.user.updateMany({ where, data: clearDiscordAttempt });
      return redirect(status);
    };
    const error = request.nextUrl.searchParams.get("error");
    if (error) return await fail(error === "access_denied" ? "denied" : "unavailable");
    const code = request.nextUrl.searchParams.get("code");
    if (!code || code.length > 512) return await fail("expired");
    const id = await discordIdentity(config, code);
    if (!id) return await fail("unavailable");
    try {
      return redirect(await prisma.$transaction(tx => finishDiscordLink(tx, owner, state, id, new Date())));
    } catch (error) {
      if ((error as { code?: string } | null)?.code === "P2002") return await fail("already-linked");
      throw error;
    }
  } catch {
    return redirect("unavailable");
  }
}
