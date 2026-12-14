import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/auth";

import { prisma } from "@/lib/prisma";
import { publicUpmanWhere, upmanDetailWhere } from "@/lib/upman-visibility";
import { getUpmanRarityLabel } from "@/lib/upman-rarity";
import { resolvePublicCreatorIdentity } from "@/lib/upman-identity";




export const dynamic = "force-dynamic";
export const revalidate = 0;

type PublicIdentity = { displayName: string; avatar: string | null; twitchLogin: string | null };
type DetailUpman = {
  id: string; slug: string; name: string; image: string; rarity: string; creator: string; creatorTwitch: string | null;
  creatorPersonId: string | null; representedPersonId: string | null; dexVisibility: string;
  creatorPerson: { id: string; displayName: string; isPublic: boolean; user: { avatar: string | null; twitchLogin: string } | null } | null;
  representedPerson: { id: string; displayName: string; isPublic: boolean; user: { avatar: string | null; twitchLogin: string } | null } | null;
};

export default async function UpmanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const session = await auth();
  const twitchUserId = session?.user?.twitchUserId;
  const currentUser = twitchUserId
    ? await prisma.user.findUnique({ where: { twitchUserId }, select: { id: true } })
    : null;
  const upman = await prisma.upman.findFirst({
    where: upmanDetailWhere(slug, currentUser?.id ?? null),
    select: {
      id: true, slug: true, name: true, image: true, rarity: true, creator: true, creatorTwitch: true, creatorPersonId: true, representedPersonId: true, dexVisibility: true,
      creatorPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { avatar: true, twitchLogin: true } } } },
      representedPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { avatar: true, twitchLogin: true } } } },
    },
  });

  if (!upman) notFound();

  const publicUpmans: DetailUpman[] = await prisma.upman.findMany({
    where: publicUpmanWhere,
    orderBy: [{ name: "asc" }, { slug: "asc" }],
    select: {
      id: true, slug: true, name: true, image: true, rarity: true, creator: true, creatorTwitch: true, creatorPersonId: true, representedPersonId: true, dexVisibility: true,
      creatorPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { avatar: true, twitchLogin: true } } } },
      representedPerson: { select: { id: true, displayName: true, isPublic: true, user: { select: { avatar: true, twitchLogin: true } } } },
    },
  });
  const upmans: DetailUpman[] = upman.dexVisibility === "PUBLIC"
    ? publicUpmans
    : [...publicUpmans, upman].sort((left, right) => left.name.localeCompare(right.name) || left.slug.localeCompare(right.slug));
  const currentIndex = upmans.findIndex((candidate) => candidate.slug === slug);

  const structuredCreator = upman.creatorPerson?.isPublic ? upman.creatorPerson : null;
  const representedPerson = upman.representedPerson?.isPublic ? upman.representedPerson : null;
  const [viewer, legacyCreator] = await Promise.all([
    twitchUserId ? prisma.user.findUnique({ where: { twitchUserId }, select: { inventory: { where: { upmanId: upman.id }, select: { id: true } } } }) : null,
    !structuredCreator && upman.creatorTwitch ? prisma.user.findUnique({ where: { twitchLogin: upman.creatorTwitch }, select: { avatar: true } }) : null,
  ]);
  const creatorIdentity: PublicIdentity = resolvePublicCreatorIdentity(upman, upman.creatorPerson, legacyCreator?.avatar ?? null);
  const creatorUpmans = structuredCreator ? upmans.filter((candidate) => candidate.creatorPersonId === structuredCreator.id) : upmans.filter((candidate) => candidate.creator === upman.creator);
  const previousUpman = currentIndex > 0 ? upmans[currentIndex - 1] : null;
  const nextUpman = currentIndex < upmans.length - 1 ? upmans[currentIndex + 1] : null;

  const related=creatorUpmans.filter(candidate=>candidate.slug!==slug);
  const collected=Boolean(viewer?.inventory.length);
  return <div className="v30-reference"><main><article className={`archive-upman-page tier-${upman.rarity.toLowerCase()}`}>
    <Link className="button dex-tool" href="/upmans">Back to the catalogue</Link>
    <header className="archive-detail-hero"><div className="artwork archive-detail-art"><Image src={upman.image} alt={upman.name} width={340} height={340} priority/></div>
      <span className="rarity">{getUpmanRarityLabel(upman.rarity as Parameters<typeof getUpmanRarityLabel>[0])}</span><h1>{upman.name}</h1><p>Created by {structuredCreator?<Link href={`/people/${structuredCreator.id}`}>{creatorIdentity.displayName}</Link>:creatorIdentity.displayName}</p>
    </header>
    <section className="archive-detail-section"><h2>In your collection</h2><p>{!twitchUserId?"Connect with Twitch to see your collection status.":collected?"Collected":"Not collected yet"}</p>{collected&&<Link className="button dex-tool" href="/my-collection">View My Collection</Link>}</section>
    {(structuredCreator||related.length>0)&&<section id="creator-view" className="archive-detail-section"><h2>Creator</h2>{structuredCreator&&<div className="archive-detail-identity">{creatorIdentity.avatar&&<Image unoptimized className="dex-avatar" src={creatorIdentity.avatar} alt="" width={35} height={35}/>}<span>{creatorIdentity.twitchLogin?"@"+creatorIdentity.twitchLogin:creatorIdentity.displayName}</span><Link className="button dex-tool" href={`/people/${structuredCreator.id}`}>View creator profile</Link></div>}{related.length>0&&<><h3>More from {creatorIdentity.displayName}</h3><ul className="archive-detail-works">{related.map(u=><li key={u.slug} className={`tier-${u.rarity.toLowerCase()}`}><Link href={`/upmans/${u.slug}`}><Image src={u.image} alt="" width={130} height={86}/><span>{u.name}</span><small>{u.rarity}</small></Link></li>)}</ul></>}</section>}
    {representedPerson&&<section id="person-view" className="archive-detail-section"><h2>Person represented</h2><div className="archive-detail-identity">{representedPerson.user?.avatar&&<Image unoptimized className="dex-avatar" src={representedPerson.user.avatar} alt="" width={35} height={35}/>}<strong>{representedPerson.displayName}</strong><Link className="button dex-tool" href={`/people/${representedPerson.id}`}>View public profile</Link></div></section>}
    <nav className="archive-detail-pager" aria-label="Browse Upmans">{previousUpman&&<Link className="button dex-tool" href={`/upmans/${previousUpman.slug}`}>Previous Upman · {previousUpman.name}</Link>}{nextUpman&&<Link className="button dex-tool" href={`/upmans/${nextUpman.slug}`}>Next Upman · {nextUpman.name}</Link>}</nav>
  </article></main></div>;
}