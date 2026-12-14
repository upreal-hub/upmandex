import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isDiscordId } from "@/lib/discord-link";
import { prisma } from "@/lib/prisma";
import { capsuleKey, changeCapsules } from "@/lib/pull-capsules";

function configuredLimit(name: string, fallback: number, ceiling: number) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isInteger(value) && value >= 1 && value <= ceiling ? value : 0;
}

type Plan = { id: string; actor: string; guild: string; expires: number; members: string[]; people: string[];
  amount: number; reason: string };

const sign = (payload: string) => createHmac("sha256", process.env.CLOUD_UPMAN_API_SECRET!)
  .update("capsule-admin:" + payload).digest();

function readPlan(token: unknown): Plan | null {
  if (typeof token !== "string" || token.length > 10_000) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const supplied = Buffer.from(signature, "base64url");
  const expected = sign(payload);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  try { return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")); }
  catch { return null; }
}

export async function administerCapsules(body: Record<string, unknown>, guild: string) {
  const actor = body.actor;
  const allowed = (process.env.CAPSULE_ADMIN_DISCORD_IDS || "").split(",").map(id => id.trim());
  if (!isDiscordId(actor) || !allowed.includes(actor) || body.guild !== guild) return { status: "forbidden" };
  const admin = await prisma.user.findUnique({ where: { discordUserId: actor }, select: {
    role: true, discordLinkedPersonId: true, person: { select: { id: true } },
  } });
  if (admin?.role !== "ADMIN" || !admin.person || admin.discordLinkedPersonId !== admin.person.id) return { status: "forbidden" };
  const limit = configuredLimit("CAPSULE_ADMIN_MEMBER_LIMIT", 40, 100);
  const maxAmount = configuredLimit("CAPSULE_ADMIN_AMOUNT_LIMIT", 10, 100);
  if (body.operation === "capsule-history") {
    const member = body.member;
    const page = body.page ?? 1;
    if (!isDiscordId(member) || typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > 100) return { status: "invalid" };
    const user = await prisma.user.findUnique({ where: { discordUserId: member },
      select: { discordLinkedPersonId: true, person: { select: { id: true } } } });
    if (!user?.person || user.person.id !== user.discordLinkedPersonId) return { status: "unlinked" };
    const entries = await prisma.pullCapsuleTransaction.findMany({ where: { personId: user.person.id },
      orderBy: [{ createdAt: "desc" }, { key: "desc" }], take: 6, skip: (page - 1) * 5,
      select: { amount: true, reason: true, source: true, createdAt: true } });
    return { status: "history", page, more: entries.length > 5, entries: entries.slice(0, 5) };
  }

  if (!limit || !maxAmount) return { status: "invalid-limits" };
  if (body.operation === "capsule-confirm") {
    const plan = readPlan(body.token);
    if (!plan || plan.actor !== actor || plan.guild !== guild) return { status: "invalid-confirmation" };
    if (plan.expires <= Date.now()) return { status: "expired-confirmation" };
    if (plan.members.length > limit) return { status: "member-limit", limit };
    if (Math.abs(plan.amount) > maxAmount) return { status: "amount-limit", limit: maxAmount };
    return prisma.$transaction(async tx => {
      const consumed = await tx.pullCapsuleConfirmation.createMany({ data: [{ id: plan.id }], skipDuplicates: true });
      if (!consumed.count) return { status: "used-confirmation" };
      const current = await tx.$queryRaw<{ discordUserId: string; personId: string }[]>`
        SELECT u."discordUserId", p.id AS "personId" FROM "User" u JOIN "Person" p ON p."userId" = u.id
        WHERE u."discordUserId" = ANY(${plan.members}::text[]) AND u."discordLinkedPersonId" = p.id
        ORDER BY u."discordUserId" FOR UPDATE OF u,p
      `;
      let changed = 0, rejected = 0, insufficientBalance = 0;
      const expected = new Map(plan.members.map((member, index) => [member, plan.people[index]]));
      for (const owner of current) {
        if (expected.get(owner.discordUserId) !== owner.personId) continue;
        const result = await changeCapsules(tx, { key: capsuleKey("admin", plan.id, owner.personId),
          personId: owner.personId, amount: plan.amount, source: "admin", eventId: plan.id,
          reason: plan.reason, actorId: admin.person!.id });
        if (result === "recorded") changed++;
        else {
          rejected++;
          if (plan.amount < 0 && result === "balance-limit") insufficientBalance++;
        }
      }
      return { status: "complete", changed, rejected, insufficientBalance, skipped: plan.members.length - changed - rejected };
    }, { timeout: 15_000 });
  }

  const { members, reason, amount, interactionId } = body;
  if (body.operation !== "capsule-preview" || !isDiscordId(interactionId) || !Array.isArray(members) || !members.length ||
      typeof amount !== "number" || !Number.isSafeInteger(amount) || !amount ||
      typeof reason !== "string" || !reason.trim() || reason.length > 160) return { status: "invalid" };
  if (members.length > limit) return { status: "member-limit", limit };
  if (Math.abs(amount) > maxAmount) return { status: "amount-limit", limit: maxAmount };
  if (!members.every(isDiscordId)) return { status: "invalid" };
  const users = await prisma.user.findMany({ where: { discordUserId: { in: members } }, select: {
    discordUserId: true, discordLinkedPersonId: true, person: { select: { id: true } },
  } });
  const targets = users.flatMap(user => user.person && user.discordLinkedPersonId === user.person.id && user.discordUserId
    ? [{ member: user.discordUserId, person: user.person.id }] : []);
  if (!targets.length) return { status: "unlinked" };
  const plan: Plan = { id: capsuleKey(guild, actor, interactionId), actor, guild, expires: Date.now() + 60_000,
    members: targets.map(target => target.member), people: targets.map(target => target.person), amount, reason: reason.trim() };
  const payload = Buffer.from(JSON.stringify(plan)).toString("base64url");
  return { status: "preview", members: plan.members, total: amount * targets.length,
    token: payload + "." + sign(payload).toString("base64url") };
}
