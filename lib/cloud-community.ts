import "server-only";
import { createHash } from "node:crypto";
import { creditDailyCapsule,dailyCapsuleContext } from "@/lib/daily-pull-capsules";
import { configuredCapsuleRules } from "@/lib/pull-capsule-rules";
import { prisma } from "@/lib/prisma";
import { dayFormatter, splitCommunityTime, type CommunityEvent } from "@/lib/cloud-community-policy";

type EventInput = Omit<CommunityEvent, "kind"> & { kind: CommunityEvent["kind"] | "event" };
const key = (parts: string[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
const communityDay = () => dayFormatter(process.env.CLOUD_UPMAN_ACTIVITY_TIMEZONE || "Europe/Paris");

export async function recordCommunityActivity(guild: string, events: EventInput[]) {
  const day = communityDay();
  const members = [...new Set(events.map(event => event.member))].sort();
  return prisma.$transaction(async tx => {
    const owners = await tx.$queryRaw<{ discordUserId: string; discordLinkedSince: Date; personId: string }[]>`
      SELECT u."discordUserId", u."discordLinkedSince", p.id AS "personId"
      FROM "User" u JOIN "Person" p ON p."userId" = u.id
      WHERE u."discordUserId" = ANY(${members}::text[]) AND u."discordLinkedSince" IS NOT NULL AND u."discordLinkedPersonId" = p.id
      ORDER BY u."discordUserId" FOR UPDATE OF u, p
    `;
    const byMember = new Map(owners.map(owner => [owner.discordUserId, owner]));
    let recorded = 0;
    const touched = new Map<string, Set<string>>();
    const batch=events.flatMap(event=>{
      const owner=byMember.get(event.member);
      if(!owner||event.start<owner.discordLinkedSince.getTime()||event.kind==="voice")return [];
      return [{key:key([guild,event.kind,event.id,event.member]),personParticipationKey:event.kind==="announcement"||event.kind==="event"?key([guild,event.kind,event.id,owner.personId]):null,personId:owner.personId,kind:event.kind,day:day(event.start),startedAt:new Date(event.start),endedAt:new Date(event.end),amount:1}];
    });
    if(batch.length){
      const inserted=await tx.communityActivityEvent.createManyAndReturn({data:batch,skipDuplicates:true,select:{personId:true,day:true}});
      recorded+=inserted.length;
      for(const row of inserted){const days=touched.get(row.personId)??new Set<string>();days.add(row.day);touched.set(row.personId,days);}
    }
    for (const event of events) {
      if(event.kind!=="voice")continue;
      const owner = byMember.get(event.member);
      if (!owner || event.start < owner.discordLinkedSince.getTime()) continue;
      if (await tx.communityActivityEvent.findFirst({
        where: { personId: owner.personId, kind: "voice", startedAt: { lt: new Date(event.end) }, endedAt: { gt: new Date(event.start) } },
        select: { key: true },
      })) continue;
      const segments = splitCommunityTime(event.start,event.end,day);
      const { count } = await tx.communityActivityEvent.createMany({
        skipDuplicates: true,
        data: segments.map(segment => ({
          key: key([guild, event.kind, event.id, event.member, ...(event.kind === "voice" ? [segment.day] : [])]),
          personParticipationKey: null,
          personId: owner.personId, kind: event.kind, day: segment.day,
          startedAt: new Date(segment.start), endedAt: new Date(segment.end),
          amount: event.kind === "voice" ? segment.end - segment.start : 1,
        })),
      });
      if (count) {
        recorded++;
        const days = touched.get(owner.personId) ?? new Set<string>();
        for (const segment of segments) days.add(segment.day);
        touched.set(owner.personId, days);
      }
    }
    const now = Date.now();
    if(touched.size&&process.env.CAPSULE_DAILY_ACTIVATED_AT){
      const context=await dailyCapsuleContext(tx);
      for (const [personId, days] of touched) for (const eventDay of days) await creditDailyCapsule(tx, personId, now, eventDay,context);
    }
    return recorded;
  }, { timeout: 12_000 });
}

export async function getCommunityActivity(personId: string, firstDiscordLinkedAt: Date | null, now = Date.now()) {
  const day = communityDay()(now);
  const rules = await configuredCapsuleRules();
  const rows = await prisma.communityActivityEvent.groupBy({
    by: ["day", "kind"], where: { personId }, _sum: { amount: true }, _min: { startedAt: true }, _max: { endedAt: true },
  });
  const today = { messages: 0, chatSpanMs: 0, voiceMs: 0, announcements: 0 };
  const lifetime = { messages: 0, chatDays: 0, voiceMs: 0, voiceDays: 0, announcements: 0, events: 0,
    linkedOnce: firstDiscordLinkedAt !== null };
  for (const row of rows) {
    const amount = row._sum.amount ?? 0;
    if (row.kind === "chat") {
      const span = (row._max.endedAt?.getTime() ?? 0) - (row._min.startedAt?.getTime() ?? 0);
      lifetime.messages += amount;
      if (amount >= rules.chatMessages && span >= rules.chatSpanMs) lifetime.chatDays++;
      if (row.day === day) { today.messages = amount; today.chatSpanMs = span; }
    } else if (row.kind === "voice") {
      lifetime.voiceMs += amount;
      if (amount >= rules.voiceMs) lifetime.voiceDays++;
      if (row.day === day) today.voiceMs = amount;
    } else if (row.kind === "announcement") {
      lifetime.announcements += amount;
      if (row.day === day) today.announcements = amount;
    } else if (row.kind === "event") lifetime.events += amount;
  }
  return { day, today, lifetime };
}
