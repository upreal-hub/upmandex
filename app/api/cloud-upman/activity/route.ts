import {recordIntegrationError} from "@/lib/database-health";
import { NextResponse } from "next/server";
import { hasVerifiedDiscordPerson, isDiscordId, matchesSecret } from "@/lib/discord-link";
import { readCommunityEvent } from "@/lib/cloud-community-policy";
import { getCommunityActivity, recordCommunityActivity } from "@/lib/cloud-community";
import { breachStatus } from "@/lib/cloud-breach";
import { dailyCapsuleProgress } from "@/lib/daily-pull-capsules";
import { configuredCapsuleRules } from "@/lib/pull-capsule-rules";
import { administerCapsules } from "@/lib/pull-capsule-admin";
import { deliveredAnnouncementIds, dueDiscordAnnouncements, dueDiscordExpirations, expireDiscordAnnouncement, finishDiscordAnnouncement, readAdminRecord, reserveDiscordAnnouncement } from "@/lib/admin-v07-store";
import { parseAdminRecord, recordKey } from "@/lib/admin-v07-config";
import { prisma } from "@/lib/prisma";

const reply = (data: object, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const secret = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!matchesSecret(process.env.CLOUD_UPMAN_API_SECRET, secret)) return reply({ error: "Unauthorized" }, 401);
  if (process.env.UPMANDEX_MEW_RUNTIME_ENABLED === "1") return reply({ error: "Unavailable" }, 503);
  try {
    const raw = await request.text();
    if (raw.length > 32_000) return reply({ error: "Batch too large" }, 413);
    const body = JSON.parse(raw);
    if ((body?.operation === "read" || body?.operation === "capsules") && isDiscordId(body.discordUserId)) {
      const user = await prisma.user.findUnique({ where: { discordUserId: body.discordUserId },
        select: { discordLinkedPersonId: true, discordLinkedSince: true, person: { select: { id: true, firstDiscordLinkedAt: true } } } });
      if (!hasVerifiedDiscordPerson(user)) return reply({ linked: false });
      if (body.operation === "capsules") {
        const [progress, balance, breach] = await Promise.all([
          dailyCapsuleProgress(prisma, user.person.id, Date.now()),
          prisma.pullCapsuleBalance.findUnique({ where: { personId: user.person.id }, select: { available: true } }),
          breachStatus(),
        ]);
        const { earned, enabled, chatMessages, chatSpanMs, voiceMs, announcementRequired, participated, targets } = progress;
        return reply({ linked: true, available: balance?.available ?? 0, breach, daily: {
          earned, enabled, chatMessages, chatSpanMs, voiceMs, announcementRequired, participated, targets,
        } });
      }
      const rules = await configuredCapsuleRules();
      return reply({ linked: true, activity: {
        ...await getCommunityActivity(user.person.id, user.person.firstDiscordLinkedAt),
        targets: { chatMessages: rules.chatMessages, chatSpanMs: rules.chatSpanMs, voiceMs: rules.voiceMs },
      } });
    }
    const guild = process.env.CLOUD_UPMAN_ACTIVITY_GUILD_ID;
    if (["announcements-due","announcement-reserve","announcement-finish","announcement-expire"].includes(body?.operation)) {
      if (!isDiscordId(guild) || body.guild !== guild) return reply({ error: "Guild not authorized" }, 403);
      if (body.operation === "announcements-due") {
        const [announcements,expirations]=await Promise.all([dueDiscordAnnouncements(),dueDiscordExpirations()]);
        return reply({announcements,expirations});
      }
      if (typeof body.key !== "string" || !recordKey.test(body.key)) return reply({ error: "Invalid key" },400);
      if (body.operation === "announcement-reserve") return reply({ delivery: await reserveDiscordAnnouncement(body.key) });
      if (body.operation === "announcement-expire" && typeof body.deliveryId === "string")
        return reply({recorded:await expireDiscordAnnouncement(body.key,body.deliveryId)});
      if (typeof body.deliveryId !== "string" || !/^[0-9a-f-]{36}$/.test(body.deliveryId) ||
          (body.state!=="sent" && body.state!=="failed") || (body.state==="sent" && !isDiscordId(body.messageId))) {
        return reply({ error: "Invalid delivery" },400);
      }
      return reply({ recorded: await finishDiscordAnnouncement(body.key,body.deliveryId,{
        state:body.state,messageId:body.state==="sent"?body.messageId:undefined,
      }) });
    }
    if (body?.operation === "configuration") {
      if (!isDiscordId(guild) || body.guild !== guild) return reply({ error: "Guild not authorized" }, 403);
      const record = await readAdminRecord("discord");
      const config = record && parseAdminRecord("discord",record.data);
      return reply({ revision: record?.revision ?? 0, config, announcementIds: await deliveredAnnouncementIds() });
    }
    if (["capsule-preview", "capsule-confirm", "capsule-history"].includes(body?.operation)) {
      if (!isDiscordId(guild)) return reply({ status: "forbidden" }, 403);
      const result = await administerCapsules(body, guild);
      return reply(result, result.status === "forbidden" ? 403 : 200);
    }
    if (body?.operation !== "record" || !Array.isArray(body.events) || body.events.length < 1 || body.events.length > 60) {
      return reply({ error: "Invalid request" }, 400);
    }
    if (!isDiscordId(guild) || body.guild !== guild) return reply({ error: "Guild not authorized" }, 403);
    const now = Date.now();
    // Drop stale or malformed rows individually so they cannot stop later valid batches.
    const events = body.events.flatMap((row: unknown) => {
      const event = readCommunityEvent(row, now);
      return event ? [event] : [];
    });
    return reply({ recorded: events.length ? await recordCommunityActivity(guild, events) : 0 });
  } catch (error) {
    if(!(error instanceof SyntaxError))recordIntegrationError("cloudUpman");
    return error instanceof SyntaxError ? reply({ error: "Invalid JSON" }, 400) : reply({ error: "Unavailable" }, 503);
  }
}
