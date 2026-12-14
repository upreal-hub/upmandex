import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { questCatalog, questLevels } from "@/lib/quest-catalog";
import { effectiveQuestCatalog } from "@/lib/admin-v07-store";
import { questJournal } from "@/lib/quest-journal";

const reply = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function readOwner() {
  const id = (await auth())?.user?.twitchUserId;
  if (!id) return null;
  return (await prisma.user.findUnique({ where: { twitchUserId: id }, select: { person: { select: { id: true } } } }))?.person ?? null;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("view") === "catalog") { try { return reply({ families: await effectiveQuestCatalog(prisma) }); } catch { return reply({ error: "Catalogue unavailable." }, 503); } }
  try {
    if (params.get("view") === "public") {
      const id = params.get("profile");
      if (!id || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return reply({ error: "Profile unavailable." }, 404);
      const keys = questCatalog.filter(item => item.category === "Collection").flatMap(item => item.levels.map(level => level.id));
      const person = await prisma.person.findFirst({ where: { id, isPublic: true }, select: {
        questLevels: { where: { levelKey: { in: keys } }, select: { levelKey: true } },
      } });
      if (!person) return reply({ error: "Profile unavailable." }, 404);
      return reply({ reached: person.questLevels.map(row => row.levelKey) });
    }
    const owner = await readOwner();
    if (!owner) return reply({ error: "Sign in with Twitch." }, 401);
    const journal = await questJournal(owner.id);
    return journal ? reply(journal) : reply({ error: "Profile unavailable." }, 404);
  } catch {
    return reply({ error: "Quest Journal is temporarily unavailable." }, 503);
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ error: "Invalid origin." }, 403);
  const input = await request.json().catch(() => null);
  const operation = input?.action === "claim-all" ? { all: true } as const
    : input?.action === "claim" && typeof input.levelId==="string" &&
      (questLevels.some(level => level.id === input.levelId)||/^custom-[a-z0-9-]{1,60}:(?:[1-9]|10)$/.test(input.levelId))
      ? { levelId: input.levelId } : null;
  if (!operation) return reply({ error: "Invalid quest reward." }, 400);
  try {
    const owner = await readOwner();
    if (!owner) return reply({ error: "Sign in with Twitch." }, 401);
    const journal = await questJournal(owner.id, operation);
    return journal ? reply(journal) : reply({ error: "Profile unavailable." }, 404);
  } catch {
    return reply({ error: "The claim could not be completed. You can try again." }, 503);
  }
}
