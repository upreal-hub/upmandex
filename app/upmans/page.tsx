import { breachBadgeStatus } from "@/lib/cloud-breach";
import { auth } from "@/auth";
import UpmandexGallery, { type UpmandexEntry } from "@/components/UpmandexGallery";
import { prisma } from "@/lib/prisma";
import { publicUpmanWhere } from "@/lib/upman-visibility";
import { resolvePublicCreatorIdentity } from "@/lib/upman-identity";



export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function UpmansPage() {
  const session = await auth();
  const twitchUserId = session?.user?.twitchUserId;

  const [upmans, viewer, breach] = await Promise.all([
    prisma.upman.findMany({
      where: publicUpmanWhere,
      orderBy: [{ name: "asc" }, { slug: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        image: true,
        rarity: true,
        creator: true,
        creatorTwitch: true,
        creatorPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { twitchLogin: true, avatar: true } } } },
        representedPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { avatar: true } } } },
      },
    }),
    twitchUserId
      ? prisma.user.findUnique({
          where: { twitchUserId },
          select: {
            inventory: { where: { upman: publicUpmanWhere }, select: { upmanId: true } },
            person: { select: { capsuleBalance: { select: { available: true } } } },
          },
        })
      : null,
    breachBadgeStatus(),
  ]);

  const creatorLogins = upmans
    .filter((upman) => !upman.creatorPerson?.isPublic)
    .map((upman) => upman.creatorTwitch)
    .filter((login): login is string => Boolean(login));

  const creatorUsers = creatorLogins.length > 0
    ? await prisma.user.findMany({
        where: { twitchLogin: { in: creatorLogins } },
        select: { twitchLogin: true, avatar: true },
      })
    : [];

  const avatarsByTwitchLogin = new Map(
    creatorUsers.map((user) => [user.twitchLogin, user.avatar]),
  );
  const ownedUpmanIds = new Set(viewer?.inventory.map((item) => item.upmanId));
  const entries: UpmandexEntry[] = upmans.map((upman) => {
    const identity = resolvePublicCreatorIdentity(
      upman,
      upman.creatorPerson,
      upman.creatorTwitch ? avatarsByTwitchLogin.get(upman.creatorTwitch) ?? null : null,
    );
    return {
    slug: upman.slug,
    name: upman.name,
    image: upman.image,
    rarity: upman.rarity as UpmandexEntry["rarity"],
    creator: identity.displayName,
    creatorTwitch: identity.twitchLogin,
    creatorAvatar: identity.avatar,
    creatorHref: upman.creatorPerson?.isPublic ? "/people/" + upman.creatorPerson.id : null,
    represented: upman.representedPerson?.isPublic ? {name: upman.representedPerson.displayName, avatar: upman.representedPerson.user?.avatar ?? null, href: "/people/" + upman.representedPerson.id} : null,
    owned: ownedUpmanIds.has(upman.id),
  }; });

  return <div className="v30-reference v30-archive-shell" data-screen="upmans">
    <main><UpmandexGallery upmans={entries}
      collection={viewer ? {ownedCount: viewer.inventory.length, totalCount: upmans.length} : null}
      balance={viewer?.person ? viewer.person.capsuleBalance?.available ?? 0 : null}
      breach={breach} /></main>
  </div>;
}

