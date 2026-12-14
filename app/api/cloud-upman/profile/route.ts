import {recordIntegrationError} from "@/lib/database-health";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isSitePrivate } from "@/lib/site-publication";
import { hasVerifiedDiscordPerson, isDiscordId, matchesSecret } from "@/lib/discord-link";
import { cloudUpmanStatistics, cloudViews } from "@/lib/cloud-upman-statistics";

const response = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const secret = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!matchesSecret(process.env.CLOUD_UPMAN_API_SECRET, secret)) return response({ error: "Unauthorized" }, 401);
  if (process.env.UPMANDEX_MEW_RUNTIME_ENABLED === "1") return response({ error: "Unavailable" }, 503);
  try {
    const body = await request.json().catch(() => null);
    if (!isDiscordId(body?.discordUserId)) return response({ error: "Invalid Discord ID" }, 400);
    const view = cloudViews.find(item => item === body.view);
    if (body.view !== undefined && !view) return response({ error: "Invalid view" }, 400);
    const user = await prisma.user.findUnique({
      where: { discordUserId: body.discordUserId },
      select: { id: true, twitchUserId: true, avatar: true, discordLinkedPersonId: true, discordLinkedSince: true,
        person: { select: { id: true, displayName: true, isPublic: true, equippedTitleAchievementKey: true } } },
    });
    if (!user || !hasVerifiedDiscordPerson(user)) return response({ linked: false });
    if (!user.person.isPublic || await isSitePrivate()) return response({ linked: true, profile: null });
    const avatar = user.avatar && /^https:\/\/[^\s]+$/i.test(user.avatar) ? user.avatar : null;
    const profile = { displayName: user.person.displayName, avatar, path: `/people/${encodeURIComponent(user.person.id)}` };
    if (!view) return response({ linked: true, profile });
    const stats = user.twitchUserId
      ? await cloudUpmanStatistics(view, { id: user.id, twitchUserId: user.twitchUserId, person: user.person }).catch(() => null)
      : null;
    return response({ linked: true, profile, stats });
  } catch {
    recordIntegrationError("cloudUpman");
    return response({ error: "Unavailable" }, 503);
  }
}
