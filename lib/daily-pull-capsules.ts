import "server-only";
import type { Prisma } from "@/app/generated/prisma/client";
import { deliveredAnnouncementIds } from "@/lib/admin-v07-store";
import { parseAdminRecord } from "@/lib/admin-v07-config";
import { dayFormatter } from "@/lib/cloud-community-policy";
import { configuredCapsuleRules } from "@/lib/pull-capsule-rules";
import { capsuleKey, changeCapsules } from "@/lib/pull-capsules";

export async function dailyCapsuleContext(tx: Prisma.TransactionClient) {
  const rules = await configuredCapsuleRules(tx);
  const record=await tx.adminRecord.findUnique({where:{scope_key:{scope:"discord",key:"default"}},select:{data:true}});
  const config=record && parseAdminRecord("discord",record.data);
  const configured=config ? config.announcements as string[] :
    (process.env.CAPSULE_ANNOUNCEMENT_IDS || "").split(",").map(value => value.trim()).filter(Boolean);
  configured.push(...await deliveredAnnouncementIds(tx));
  if (configured.some(id => !/^[1-9]\d{16,19}$/.test(id))) throw new Error("Invalid announcement configuration");
  return {rules,configured};
}
type DailyContext=Awaited<ReturnType<typeof dailyCapsuleContext>>;
export async function dailyCapsuleProgress(tx: Prisma.TransactionClient, personId: string, now: number, eventDay?: string, context?:DailyContext) {
  const {rules,configured}=context??await dailyCapsuleContext(tx);
  const day=dayFormatter(rules.timeZone);const today=eventDay??day(now);
  const eligible = configured.filter(id => {
    const published = Number(BigInt(id) >> BigInt(22)) + 1_420_070_400_000;
    return published <= now && day(published) === today;
  });
  const announcementRequired = rules.announcementRequiredWhenPublished && eligible.length > 0;
  const activationRaw = process.env.CAPSULE_DAILY_ACTIVATED_AT;
  const activation = activationRaw ? Date.parse(activationRaw) : NaN;
  if (activationRaw && !Number.isFinite(activation)) throw new Error("Invalid capsule activation time");
  const key = capsuleKey("daily", personId, today);
  const [rows, credit] = await Promise.all([
    tx.communityActivityEvent.groupBy({ by: ["kind"], where: { personId, day: today },
      _sum: { amount: true }, _min: { startedAt: true }, _max: { endedAt: true } }),
    tx.pullCapsuleTransaction.findUnique({ where: { key }, select: { key: true } }),
  ]);
  const chat = rows.find(row => row.kind === "chat");
  const chatMessages = chat?._sum.amount ?? 0;
  const chatSpanMs = (chat?._max.endedAt?.getTime() ?? 0) - (chat?._min.startedAt?.getTime() ?? 0);
  const voiceMs = rows.find(row => row.kind === "voice")?._sum.amount ?? 0;
  // Reaction credit must refer to an announcement published on this day.
  const guild = process.env.CLOUD_UPMAN_ACTIVITY_GUILD_ID;
  const participated = Boolean(guild && eligible.length && await tx.communityActivityEvent.findFirst({
    where: { personId, kind: "announcement", day: today, personParticipationKey: {
      in: eligible.map(id => capsuleKey(guild, "announcement", id, personId)),
    } }, select: { key: true },
  }));
  return {
    key, day: today, dailyAmount: rules.dailyAmount, earned: Boolean(credit), enabled: activation <= now && day(activation) <= today,
    chatMessages, chatSpanMs, voiceMs, announcementRequired, participated,
    targets: { chatMessages: rules.chatMessages, chatSpanMs: rules.chatSpanMs, voiceMs: rules.voiceMs },
    eligible: chatMessages >= rules.chatMessages && chatSpanMs >= rules.chatSpanMs &&
      voiceMs >= rules.voiceMs && (!announcementRequired || participated),
  };
}

export async function creditDailyCapsule(tx: Prisma.TransactionClient, personId: string, now: number, eventDay?: string, context?:DailyContext) {
  if (!process.env.CAPSULE_DAILY_ACTIVATED_AT) return;
  const progress = await dailyCapsuleProgress(tx, personId, now, eventDay,context);
  if (progress.enabled && progress.eligible && !progress.earned) {
    await changeCapsules(tx, { key: progress.key, personId, amount: progress.dailyAmount,
      source: "daily", eventId: progress.day, reason: "Daily Community Reward earned" });
  }
}
