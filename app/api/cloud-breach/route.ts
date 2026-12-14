import { auth } from "@/auth";
import { breachStatus, openPullCapsules } from "@/lib/cloud-breach";
import { prisma } from "@/lib/prisma";

const reply = (result: object, status = 200) =>
  Response.json(result, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const twitchUserId = (await auth())?.user?.twitchUserId;
  if (!twitchUserId) return reply({ status: "unauthorized" }, 401);
  const user = await prisma.user.findUnique({ where: { twitchUserId },
    select: { person: { select: { capsuleBalance: { select: { available: true } } } } } });
  if (!user?.person) return reply({ status: "unlinked" }, 409);
  return reply({ status: await breachStatus(), available: user.person.capsuleBalance?.available ?? 0 });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ status: "forbidden" }, 403);
  const twitchUserId = (await auth())?.user?.twitchUserId;
  if (!twitchUserId) return reply({ status: "unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  if (!body || (body.count !== 1 && body.count !== 10) || typeof body.operationId !== "string" ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(body.operationId)) return reply({ status: "invalid" }, 400);
  try {
    const result = await openPullCapsules(twitchUserId, body.operationId.toLowerCase(), body.count);
    return reply(result, result.status === "resolved" ? 200 : result.status === "unavailable" ? 503 : 409);
  } catch {
    return reply({ status: "unavailable" }, 503);
  }
}
