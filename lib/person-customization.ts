import "server-only";

import { getAchievementCosmetic, getAchievementDefinition, type CosmeticSlot } from "@/lib/achievements";
import { ProfileCosmeticAssetType } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { isPersonalProfileBackgroundSchemaAvailable } from "@/lib/personal-profile-background";

export type PersonCosmeticLoadout = {
  equippedTitleAchievementKey: string | null;
  equippedBackgroundAchievementKey: string | null;
  equippedBannerAchievementKey: string | null;
  equippedAccentAchievementKey: string | null;
  equippedCustomBackgroundId: string | null;
  equippedCustomBannerId: string | null;
  featuredAchievementKeys: string[];
};

export class PersonCustomizationError extends Error {
  constructor(public readonly status: 403 | 404 | 400, message: string) {
    super(message);
  }
}

type CosmeticLoadoutKey = Exclude<keyof PersonCosmeticLoadout, "featuredAchievementKeys">;

const cosmeticSlots: Array<[CosmeticSlot, CosmeticLoadoutKey]> = [
  ["title", "equippedTitleAchievementKey"],
  ["background", "equippedBackgroundAchievementKey"],
  ["banner", "equippedBannerAchievementKey"],
  ["accent", "equippedAccentAchievementKey"],
];

/** The single authoritative write path for an owner's achievement cosmetic loadout. */
export async function updatePersonCosmeticLoadout(personId: string, userId: string, loadout: PersonCosmeticLoadout, clearQuest?: "questBackground" | "questGlow" | "questTitle") {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: { userId: true },
  });
  if (!person) throw new PersonCustomizationError(404, "Person not found");
  if (person.userId !== userId) throw new PersonCustomizationError(403, "You can only customize your own profile");

  const selectedKeys = new Set<string>();
  for (const [, property] of cosmeticSlots) {
    const key = loadout[property];
    if (typeof key === "string") selectedKeys.add(key);
  }
  for (const key of loadout.featuredAchievementKeys) selectedKeys.add(key);

  for (const key of selectedKeys) {
    if (!getAchievementDefinition(key) && !getAchievementCosmetic(key, "title")) {
      throw new PersonCustomizationError(400, "Choose only known achievements");
    }
  }

  for (const [slot, property] of cosmeticSlots) {
    const key = loadout[property];
    if (key && !getAchievementCosmetic(key, slot)) {
      throw new PersonCustomizationError(400, "That achievement does not provide this cosmetic");
    }
  }

  if (loadout.equippedBackgroundAchievementKey && loadout.equippedCustomBackgroundId) {
    throw new PersonCustomizationError(400, "Choose either an achievement or custom background");
  }
  if (loadout.equippedBannerAchievementKey && loadout.equippedCustomBannerId) {
    throw new PersonCustomizationError(400, "Choose either an achievement or custom banner");
  }

  const customAssetIds = [loadout.equippedCustomBackgroundId, loadout.equippedCustomBannerId].filter((id): id is string => typeof id === "string");
  if (customAssetIds.length) {
    const personalBackgroundsAvailable = await isPersonalProfileBackgroundSchemaAvailable();
    let customAssets: Array<{ id: string; type: ProfileCosmeticAssetType; ownerUserId: string | null }>;
    if (personalBackgroundsAvailable) {
      customAssets = await prisma.profileCosmeticAsset.findMany({ where: { id: { in: customAssetIds } }, select: { id: true, type: true, ownerUserId: true } });
    } else {
      const legacyAssets = await prisma.profileCosmeticAsset.findMany({ where: { id: { in: customAssetIds } }, select: { id: true, type: true } });
      customAssets = legacyAssets.map((asset) => ({ ...asset, ownerUserId: null }));
    }
    if (customAssets.length !== customAssetIds.length) throw new PersonCustomizationError(400, "Choose only existing custom cosmetics");
    const customAssetTypes = new Map(customAssets.map((asset) => [asset.id, asset.type]));
    if (loadout.equippedCustomBackgroundId && customAssetTypes.get(loadout.equippedCustomBackgroundId) !== ProfileCosmeticAssetType.BACKGROUND) {
      throw new PersonCustomizationError(400, "Choose a background asset for your background");
    }
    if (loadout.equippedCustomBannerId && customAssetTypes.get(loadout.equippedCustomBannerId) !== ProfileCosmeticAssetType.BANNER) {
      throw new PersonCustomizationError(400, "Choose a banner asset for your banner");
    }
    if (customAssets.some((asset) => asset.ownerUserId !== null && asset.ownerUserId !== userId)) {
      throw new PersonCustomizationError(403, "You can only equip your own personal background");
    }
  }

  const unlocked = await prisma.personAchievement.findMany({
    where: { personId, achievementKey: { in: [...selectedKeys] } },
    select: { achievementKey: true },
  });
  if (unlocked.length !== selectedKeys.size) {
    throw new PersonCustomizationError(400, "Choose only unlocked achievements");
  }

  const update = {
    where: { id: personId },
    data: loadout,
    select: {
      equippedTitleAchievementKey: true,
      equippedBackgroundAchievementKey: true,
      equippedBannerAchievementKey: true,
      equippedAccentAchievementKey: true,
      equippedCustomBackgroundId: true,
      equippedCustomBannerId: true,
      featuredAchievementKeys: true,
    },
  } as const;
  if (!clearQuest) return prisma.person.update(update);
  return prisma.$transaction(async tx => {
    const person = await tx.person.update(update);
    await tx.personAppearance.updateMany({where:{personId},data:{[clearQuest]:null}});
    return person;
  });
}

