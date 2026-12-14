import { QuestGlow, QuestTitle, LegacyGlow } from "@/components/V30Artwork";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { normalizeAppearance,readAppearance,resolveQuestAppearance } from "@/lib/person-appearance";
import { getAchievementCosmetic, getAchievementProgress } from "@/lib/achievements";
import { auth } from "@/auth";
import { collectionUpmanWhere, publicUpmanWhere } from "@/lib/upman-visibility";
import { isPersonalProfileBackgroundSchemaAvailable } from "@/lib/personal-profile-background";

import AchievementsPanel from "./AchievementsPanel";
import AchievementCustomization from "./AchievementCustomization";

import PersonArtPreview from "./PersonArtPreview";
import PersonProjects from "./PersonProjects";
import PersonLinks from "./PersonLinks";
import PersonHeroLinks from "./PersonHeroLinks";

import styles from "./person.module.css";


export const dynamic = "force-dynamic";
export const revalidate = 0;


export default async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ customize?: string }> }) {
  const { id } = await params;
  const person = await prisma.person.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      displayName: true,
      appearance: true,
      isPublic: true,
      equippedTitleAchievementKey: true,
      equippedBackgroundAchievementKey: true,
      equippedBannerAchievementKey: true,
      equippedAccentAchievementKey: true,
      equippedCustomBackgroundId: true,
      equippedCustomBannerId: true,
      featuredAchievementKeys: true,
      equippedCustomBackground: { select: { id: true, type: true, name: true, image: true } },
      equippedCustomBanner: { select: { id: true, type: true, name: true, image: true } },
      user: { select: { avatar: true, twitchLogin: true } },
      artworks: {
        take: 4,
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true, image: true, title: true },
      },
      projects: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true, title: true, description: true },
      },
      links: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
        select: { id: true, platform: true, url: true },
      },
      representedUpmans: {
        where: publicUpmanWhere,
        orderBy: [{ name: "asc" }, { slug: "asc" }],
        select: { slug: true, name: true, image: true, rarity: true },
      },
      createdUpmans: {
        where: publicUpmanWhere,
        orderBy: [{ name: "asc" }, { slug: "asc" }],
        select: { slug: true, name: true, image: true, rarity: true },
      },
    },
  });

  if (!person) notFound();

  const achievementProgress = await getAchievementProgress(id);
  const twitchUserId = (await auth())?.user?.twitchUserId;
  const currentUser = twitchUserId ? await prisma.user.findUnique({ where: { twitchUserId }, select: { id: true } }) : null;
  const isOwner = Boolean(currentUser && person.userId === currentUser.id);
  if (!person.isPublic && !isOwner) notFound();
  const personalBackgroundsAvailable = isOwner && await isPersonalProfileBackgroundSchemaAvailable();
  let customAssets: Array<{ id: string; type: "BACKGROUND" | "BANNER"; name: string; image: string; ownerUserId?: string | null }> = [];
  if (isOwner) {
    if (personalBackgroundsAvailable) {
      customAssets = await prisma.profileCosmeticAsset.findMany({
        where: { OR: [{ ownerUserId: null }, { ownerUserId: currentUser!.id }] },
        select: { id: true, type: true, name: true, image: true, ownerUserId: true },
        orderBy: [{ type: "asc" }, { name: "asc" }, { id: "asc" }],
      });
    } else {
      customAssets = await prisma.profileCosmeticAsset.findMany({
        select: { id: true, type: true, name: true, image: true },
        orderBy: [{ type: "asc" }, { name: "asc" }, { id: "asc" }],
      });
    }
  }
  const collectionWhere = person.userId ? collectionUpmanWhere(person.userId, isOwner) : null;
  const [skyTotal, skyOwned, skyLatest] = person.userId && collectionWhere ? await Promise.all([
    prisma.upman.count({ where: collectionWhere }),
    prisma.inventory.count({ where: { userId: person.userId, upman: collectionWhere } }),
    prisma.inventory.findFirst({ where: { userId: person.userId, upman: collectionWhere }, orderBy: [{ obtainedAt: "desc" }, { id: "desc" }], select: { upman: { select: { name: true, slug: true } } } }),
  ]) : [0, 0, null];
  const unlockedAchievements = achievementProgress?.families.flatMap((family) => family.milestones.map((milestone) => ({ key: milestone.key, family: family.key, name: family.name, label: milestone.label, category: family.category, unlocked: milestone.isUnlocked, trackable: milestone.trackable, current: milestone.displayCurrent, target: milestone.displayTarget, cosmetic: {
    title: getAchievementCosmetic(milestone.key, "title"),
    background: getAchievementCosmetic(milestone.key, "background"),
    banner: getAchievementCosmetic(milestone.key, "banner"),
    accent: getAchievementCosmetic(milestone.key, "accent"),
  } }))) ?? [];
  const title = unlockedAchievements.find((achievement) => achievement.key === person.equippedTitleAchievementKey && achievement.unlocked) ?? null;
  const featured = person.featuredAchievementKeys.map((key) => unlockedAchievements.find((achievement) => achievement.key === key && achievement.unlocked)).filter((achievement): achievement is (typeof unlockedAchievements)[number] => Boolean(achievement));
  const customBackground = person.equippedCustomBackground;
  const customBanner = person.equippedCustomBanner;
  const background = customBackground ? null : person.equippedBackgroundAchievementKey ? getAchievementCosmetic(person.equippedBackgroundAchievementKey, "background") : null;
  const banner = customBanner ? null : person.equippedBannerAchievementKey ? getAchievementCosmetic(person.equippedBannerAchievementKey, "banner") : null;
  const accent = person.equippedAccentAchievementKey ? getAchievementCosmetic(person.equippedAccentAchievementKey, "accent") : null;

  const [rarityTotals,rarityOwned]=collectionWhere&&person.userId?await Promise.all([
    prisma.upman.groupBy({by:["rarity"],where:collectionWhere,_count:{_all:true}}),
    prisma.upman.groupBy({by:["rarity"],where:{...collectionWhere,inventory:{some:{userId:person.userId}}},_count:{_all:true}}),
  ]):[[],[]];
  const appearance=normalizeAppearance(person.appearance);
  const quest=await resolveQuestAppearance(person.id,appearance);
  const eligible=[...person.representedUpmans,...person.createdUpmans].filter(u=>u.rarity!=="Secret");
  const selectedRepresentation=appearance.representation==="none"?undefined:appearance.representation==="auto"?person.representedUpmans.find(u=>u.rarity!=="Secret"):eligible.find(u=>u.slug===appearance.representation);
  const profile = <div className="v30-reference v30-member-shell"><main className={`person-page ${styles.page}`} data-background={customBackground?"custom":background?.styleKey??"default"} data-accent={accent?.styleKey??"default"}>
    {quest.background&&<div className="member-backdrop" style={{backgroundImage:quest.background.gradient}} aria-hidden="true"/>}{!quest.background&&customBackground&&<div className={styles.customProfileBackground} aria-hidden="true"><Image src={customBackground.image} alt="" fill sizes="100vw" className={styles.customProfileImage}/></div>}<div className={styles.profileScene} aria-hidden="true"/>
    <div className="member-page"><nav className="member-nav"><Link className="button wardrobe-secondary" href="/community/members">← Back</Link>{isOwner&&<Link className="button wardrobe-secondary" href={`/people/${person.id}?customize=1`}>Customize Profile</Link>}</nav>
      <header className="member-identity" aria-labelledby="person-name">
        <div className="member-avatar">{person.user?.avatar?<Image unoptimized src={person.user.avatar} alt="" width={145} height={145}/>:person.displayName.slice(0,1)}</div>
        <div className="member-nameplate"><p className="member-kicker">Cloud Member</p><h1 id="person-name">{person.displayName}</h1>{quest.title?<QuestTitle item={quest.title}/>:title&&<span className="member-equipped-title">✦ {title.cosmetic.title?.label??title.name}</span>}
          {person.user?.twitchLogin&&<a className="member-twitch" href={`https://www.twitch.tv/${encodeURIComponent(person.user.twitchLogin)}`}>@{person.user.twitchLogin}</a>}
          <div className="member-actions"><PersonHeroLinks personName={person.displayName} links={person.links}/>{isOwner&&<Link className="button wardrobe-secondary" href={`/people/${person.id}?customize=1`}>Customize Profile</Link>}</div>
        </div>
        {selectedRepresentation&&<figure className="member-represented"><div className="wardrobe-profile-avatar">{quest.glow?<QuestGlow item={quest.glow}/>:accent&&<LegacyGlow styleKey={accent.styleKey} label={accent.label}/>}<Image className="avatar" src={selectedRepresentation.image} alt="" width={280} height={310} /></div><figcaption>{selectedRepresentation.name}</figcaption></figure>}
      </header>
      {(customBanner||banner)&&<div className={styles.header} data-banner={customBanner?"custom":banner?.styleKey??"default"}>{customBanner?<div className={styles.customProfileBanner}><Image src={customBanner.image} alt="" fill sizes="100vw" className={styles.customProfileImage}/></div>:<div className={styles.headerBanner}/>}</div>}
      <div className="member-progress-layout">
        {person.userId&&person.user?.twitchLogin&&<section className="member-panel member-sky-panel"><h2>My Sky</h2><div className="member-sky-count"><strong className="member-total">{skyOwned} <small>/ {skyTotal}</small></strong><span> Upmans discovered <strong>{skyTotal?Math.round(skyOwned/skyTotal*100):0}% complete</strong></span></div>
          <div className="member-overall"><progress max={skyTotal||1} value={skyOwned} aria-label="Collection completion"/></div>
          <div className="member-rarities">{rarityTotals.map(row=>{const owned=rarityOwned.find(r=>r.rarity===row.rarity)?._count._all??0;return <div className={`member-rarity tier-${row.rarity.toLowerCase()}`} key={row.rarity}><span>{row.rarity}</span><strong>{owned} / {row._count._all}</strong><progress max={row._count._all||1} value={owned}/></div>})}</div>
          <div className="member-sky-foot">{skyLatest&&<div className="member-latest"><h3>Latest Discovery</h3><Link href={`/upmans/${skyLatest.upman.slug}`}>{skyLatest.upman.name}</Link></div>}<div className="member-collection-actions"><span><strong>{person.createdUpmans.length}</strong> Created Upmans</span><Link className="button wardrobe-action" href={isOwner?"/my-collection":`/collection/${encodeURIComponent(person.user.twitchLogin)}`}>Explore Collection</Link></div></div>
        </section>}
        <section className="member-panel member-quest-panel"><h2>Achievements</h2><div className="member-achievements">{featured.slice(0,3).map(a=><div key={a.key}><span className="quest-emblem">✦</span><strong>{a.name}</strong><span>{a.label}</span></div>)}</div>{person.isPublic&&<PublicQuestProgress profileId={person.id}/>}{achievementProgress && <AchievementsPanel progress={achievementProgress} personId={person.id} isOwner={isOwner} achievements={unlockedAchievements} featuredAchievements={featured} identity={{ displayName: person.displayName, avatar: person.user?.avatar ?? null, twitchLogin: person.user?.twitchLogin ?? null }} loadout={{ equippedTitleAchievementKey: person.equippedTitleAchievementKey, equippedBackgroundAchievementKey: person.equippedBackgroundAchievementKey, equippedBannerAchievementKey: person.equippedBannerAchievementKey, equippedAccentAchievementKey: person.equippedAccentAchievementKey, equippedCustomBackgroundId: person.equippedCustomBackgroundId, equippedCustomBannerId: person.equippedCustomBannerId }} showCustomization={false} />}        </section>
      </div>
      {Boolean(person.createdUpmans.length||person.artworks.length||person.projects.length||isOwner)&&<section id="person-creations" className="member-panel member-creative"><h2>Creative Space</h2>
        {person.createdUpmans.length>0&&<><h3>Created Upmans · {person.createdUpmans.length} published</h3><div className="member-gallery member-works">{person.createdUpmans.map(u=><Link href={`/upmans/${u.slug}`} className="member-artwork" key={u.slug}><Image src={u.image} alt="" width={150} height={150}/><strong>{u.name}</strong><small>{u.rarity}</small></Link>)}</div></>}
        <PersonArtPreview personId={person.id} personName={person.displayName} artworks={person.artworks} isOwner={isOwner}/><PersonProjects personId={person.id} projects={person.projects} isOwner={isOwner}/>
      </section>}
      {person.representedUpmans.length>1&&<section className="member-panel"><h2>Represented Upmans</h2><div className="member-gallery">{person.representedUpmans.slice(1).map(u=><Link className="member-artwork" href={`/upmans/${u.slug}`} key={u.slug}><Image src={u.image} alt="" width={150} height={150}/><strong>{u.name}</strong></Link>)}</div></section>}
    </div>
  </main></div>;
  const startCustomizing = (await searchParams).customize === "1";
  if (isOwner && startCustomizing) return <main id="profile-customization"><AchievementCustomization personId={person.id} achievements={unlockedAchievements} customAssets={customAssets} personalBackgroundsAvailable={personalBackgroundsAvailable} identity={{ displayName: person.displayName, avatar: person.user?.avatar ?? null, twitchLogin: person.user?.twitchLogin ?? null }} loadout={{ equippedTitleAchievementKey: person.equippedTitleAchievementKey, equippedBackgroundAchievementKey: person.equippedBackgroundAchievementKey, equippedBannerAchievementKey: person.equippedBannerAchievementKey, equippedAccentAchievementKey: person.equippedAccentAchievementKey, equippedCustomBackgroundId: person.equippedCustomBackgroundId, equippedCustomBannerId: person.equippedCustomBannerId }} featuredAchievementKeys={featured.map((achievement) => achievement.key)} inline collection={{owned:skyOwned,total:skyTotal}} appearanceData={await readAppearance(person.id)} represented={person.representedUpmans.filter(u=>u.rarity!=="Secret")} created={person.createdUpmans.filter(u=>u.rarity!=="Secret")} /><div className="v30-reference v30-wardrobe-shell"><div className="wardrobe-page"><details><summary>Profile links</summary><PersonLinks personId={person.id} personName={person.displayName} links={person.links} isOwner={isOwner} /></details></div></div></main>;
  return profile;
}

import PublicQuestProgress from "@/components/PublicQuestProgress";
