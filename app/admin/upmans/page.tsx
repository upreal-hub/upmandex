import Artwork from "../workspace/Artwork";
import { prisma } from "@/lib/prisma";
import { getActiveEventUpmanConfig } from "@/lib/active-event-upman";

import UpmanManager from "./UpmanManager";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminUpmansPage() {
  const [upmans, people, eventUpmans, eventConfig] = await Promise.all([
    prisma.upman.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      image: true,
      rarity: true,
      creator: true,
      creatorTwitch: true,
      dexVisibility: true,
      isPullable: true,
      creatorPersonId: true,
      representedPersonId: true,
      creatorPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { twitchLogin: true, avatar: true } } } },
      representedPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { twitchLogin: true, avatar: true } } } },
      ownersCount: true,
      firstOwner: true,
      createdAt: true,
      acquisitionRules: { select: { id: true, method: true, isEnabled: true, externalKey: true, event: { select: { name: true } } } },
    },
    }),
    prisma.person.findMany({
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      select: { id: true, displayName: true, user: { select: { twitchLogin: true } } },
    }),
    prisma.upman.findMany({
      where: { rarity: "Event" },
      orderBy: [{ name: "asc" }, { slug: "asc" }],
      select: { id: true, slug: true, name: true },
    }),
    getActiveEventUpmanConfig(),
  ]);

  return <><header className="admin-heading"><h1>Upmans</h1></header><UpmanManager upmans={upmans} people={people} eventUpmans={eventUpmans} eventConfig={eventConfig}/><section className="admin-panel"><h2>Artwork editor</h2><Artwork upmans={upmans.map(({slug,name})=>({slug,name}))}/></section></>;
}
