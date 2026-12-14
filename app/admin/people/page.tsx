import Workspace from "../workspace/Workspace";
import { prisma } from "@/lib/prisma";

import PeopleManager from "./PeopleManager";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminPeoplePage() {
  const [people, users] = await Promise.all([
    prisma.person.findMany({
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      select: {
        id: true,
        displayName: true,
        userId: true,
        isPublic: true,
        equippedTitleAchievementKey: true,
        featuredAchievementKeys: true,
        user: { select: { id: true, twitchLogin: true, displayName: true, avatar: true } },
        _count: { select: { createdUpmans: true, representedUpmans: true, achievements: true } },
        representedUpmans: { select: { id: true, name: true, slug: true, rarity: true, image: true }, orderBy: [{ name: "asc" }, { slug: "asc" }] },
      },
    }),
    prisma.user.findMany({
      orderBy: [{ twitchLogin: "asc" }],
      select: {
        id: true,
        twitchLogin: true,
        displayName: true,
        avatar: true,
        person: { select: { id: true, displayName: true } },
      },
    }),
  ]);

  return (<> <header className="admin-heading"><h1>Members</h1></header><Workspace section="members"/>
    <PeopleManager
      people={people.map((person) => ({
        id: person.id,
        displayName: person.displayName,
        userId: person.userId,
        isPublic: person.isPublic,
        user: person.user,
        createdUpmansCount: person._count.createdUpmans,
        representedUpmansCount: person._count.representedUpmans,
        achievementsCount: person._count.achievements,
        hasEquippedTitle: Boolean(person.equippedTitleAchievementKey),
        featuredAchievementsCount: person.featuredAchievementKeys.length,
        representedUpmans: person.representedUpmans,
      }))}
      users={users.map((user) => ({
        id: user.id,
        twitchLogin: user.twitchLogin,
        displayName: user.displayName,
        avatar: user.avatar,
        linkedPerson: user.person,
      }))}
    /></>
  );
}

