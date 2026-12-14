import "server-only";

import { Prisma, ProfileCosmeticAssetType } from "@/app/generated/prisma/client";
import { getAchievementCosmetic } from "@/lib/achievements";
import { prisma } from "@/lib/prisma";
import {normalizeAppearance,resolveQuestAppearance} from "@/lib/person-appearance";
import type { AppearanceCrop } from "@/lib/appearance-model";
import {
  getStreamAchievementBackgroundAppearance,
  type StreamBackgroundAppearance,
} from "@/lib/stream-profile-backgrounds";
import { publicUpmanWhere } from "@/lib/upman-visibility";
import { streamUpmanImage } from "@/lib/stream-media-path";
import { normalizeTwitchLogin } from "@/lib/validation";

const NORMAL_UPMAN_SLUG = "normalupman";
const DEFAULT_ACCENT = {
  label: "Anniversary Default",
  styleKey: "default",
} as const;
const DEFAULT_BACKGROUND = { kind: "default" } as const;

export type StreamProfileRequest = {
  twitchUserId: string | null;
  twitchLogin: string | null;
  displayName: string | null;
};

export type StreamProfile = {
  twitchUserId: string | null;
  login: string | null;
  displayName: string | null;
  accent: {
    label: string;
    styleKey: string;
  };
  background:
    | {
        kind: "achievement";
        styleKey: string;
        appearance: StreamBackgroundAppearance;
      }
    | {
        kind: "custom";
        image: string;
      }
    | typeof DEFAULT_BACKGROUND;
  chatCrop?: AppearanceCrop;
  cardCrop?: AppearanceCrop;
  questTitle?: string;
  questGlow?: string;
  representedUpman: {
    slug: string;
    name: string;
    image: string | null;
  };
};

async function findViewer(
  twitchUserId: string | null,
  twitchLogin: string | null
) {
  const select = {
    twitchUserId: true,
    twitchLogin: true,
    displayName: true,
    person: {
      select: {
        id: true,
        isPublic: true,
        appearance: true,
        equippedAccentAchievementKey: true,
        equippedBackgroundAchievementKey: true,
        equippedCustomBackground: {
          select: { type: true, image: true },
        },
        representedUpmans: {
          where: { ...publicUpmanWhere, rarity: { not: "Secret" } },
          orderBy: [{ name: "asc" }, { slug: "asc" }],
          take: 1,
          select: { slug: true, name: true, image: true },
        },
      },
    },
  } satisfies Prisma.UserSelect;

  if (twitchUserId) {
    const user = await prisma.user.findUnique({
      where: { twitchUserId },
      select,
    });
    if (user) return user;
  }

  const normalizedLogin = normalizeTwitchLogin(twitchLogin);
  if (!normalizedLogin) return null;

  return prisma.user.findFirst({
    where: { twitchLogin: normalizedLogin, ...(twitchUserId ? { twitchUserId: null } : {}) },
    select,
  });
}

/**
 * Read-only projection for trusted stream integrations. It never creates or
 * updates Users, and only exposes public Person cosmetics and represented Upmans.
 */
export async function resolveStreamProfile(
  request: StreamProfileRequest
): Promise<StreamProfile> {
  const viewer=await findViewer(request.twitchUserId,request.twitchLogin);
  const fallbackUpman=async()=>{
    const normal=await prisma.upman.findUnique({
      where:{slug:NORMAL_UPMAN_SLUG,...publicUpmanWhere,rarity:{not:"Secret"}},
      select:{image:true},
    });
    return {slug:NORMAL_UPMAN_SLUG,name:"NormalUpman",image:streamUpmanImage(normal?.image??null)};
  };
  if (!viewer || !viewer.person?.isPublic) {
    return {
      twitchUserId: viewer?.twitchUserId ?? request.twitchUserId,
      login: viewer?.twitchLogin ?? normalizeTwitchLogin(request.twitchLogin),
      displayName: viewer?.displayName ?? request.displayName,
      accent: DEFAULT_ACCENT,
      background: DEFAULT_BACKGROUND,
      representedUpman: await fallbackUpman(),
    };
  }

  const prefs=normalizeAppearance(viewer.person.appearance);
  const quest=await resolveQuestAppearance(viewer.person.id,prefs);
  const selected=prefs.representation==="auto"?viewer.person.representedUpmans[0]:prefs.representation==="none"?null:await prisma.upman.findFirst({where:{slug:prefs.representation,...publicUpmanWhere,rarity:{not:"Secret"},OR:[{creatorPersonId:viewer.person.id},{representedPersonId:viewer.person.id}]},select:{slug:true,name:true,image:true}});
  const accentKey = viewer.person.equippedAccentAchievementKey;
  const backgroundKey = viewer.person.equippedBackgroundAchievementKey;
  const equippedKeys = [...new Set([accentKey, backgroundKey].filter((key): key is string => Boolean(key)))];
  const unlockedAchievements = equippedKeys.length
    ? await prisma.personAchievement.findMany({
        where: {
          personId: viewer.person.id,
          achievementKey: { in: equippedKeys },
        },
        select: { achievementKey: true },
      })
    : [];
  const unlockedKeys = new Set(unlockedAchievements.map((achievement) => achievement.achievementKey));
  const accent = accentKey && unlockedKeys.has(accentKey)
    ? getAchievementCosmetic(accentKey, "accent")
    : null;
  const customBackground = viewer.person.equippedCustomBackground;
  const achievementBackground = backgroundKey && unlockedKeys.has(backgroundKey)
    ? getAchievementCosmetic(backgroundKey, "background")
    : null;
  const background = quest.background ? (()=>{const colors=quest.background.gradient.match(/#[a-f0-9]{6}/gi)??["#10224b","#367db9"];return {kind:"achievement" as const,styleKey:quest.background.id,appearance:{skyTop:colors[0],skyBottom:colors.at(-1)!,glow:colors[1]??colors[0],haze:colors.at(-1)!,pattern:"none",glowX:"50%",glowY:"50%",angle:"135deg",opacity:1}};})() : customBackground?.type === ProfileCosmeticAssetType.BACKGROUND && customBackground.image
    ? { kind: "custom" as const, image: customBackground.image }
    : achievementBackground
      ? (() => {
          const appearance = getStreamAchievementBackgroundAppearance(achievementBackground.styleKey);
          return appearance
            ? { kind: "achievement" as const, styleKey: achievementBackground.styleKey, appearance }
            : DEFAULT_BACKGROUND;
        })()
      : DEFAULT_BACKGROUND;

  return {
    twitchUserId: viewer.twitchUserId ?? request.twitchUserId,
    login: viewer.twitchLogin,
    displayName: viewer.displayName,
    accent: quest.glow?{label:quest.glow.name,styleKey:quest.glow.id}:accent ?? DEFAULT_ACCENT,
    background,
    ...(viewer.person.appearance ? { chatCrop:prefs.chat, cardCrop:prefs.card } : {}),
    ...(quest.title ? { questTitle:quest.title.name } : {}),
    ...(quest.glow ? { questGlow:quest.glow.color } : {}),
    representedUpman: selected
      ? { ...selected, image: streamUpmanImage(selected.image) }
      : await fallbackUpman(),
  };
}

