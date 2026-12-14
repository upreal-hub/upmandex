const rarities = ["Common", "Rare", "Epic", "Mythic", "Legendary"] as const;
export type QuestCategory = "Collection" | "Pulls" | "Creations" | "Stream" | "Community" | "Events" | "Cloud Breach" | "Garticdle";
export function questFamily(key: string, category: QuestCategory, name: string, thresholds: number[], legacy: (string | null)[] = []) {
  return { key, category, name, levels: thresholds.map((target, index) => {
    const id = key + ":" + (index + 1);
    return { id, target, legacyKey: legacy[index] ?? null, historicalOnly: false, reward: {
      capsules: index >= 4 ? 10 : index >= 2 ? 5 : 1,
      background: { id: "quest-background:" + id, name: name + " " + (index + 1), gradient: "linear-gradient(135deg,#10224b,#367db9,#b5e3fc)" },
      glow: { id: "quest-glow:" + id, name: name + " Glow " + (index + 1), color: "#8ddcff" },
      title: { id: "quest-title:" + id, name: name + " " + (index + 1) },
    } };
  }) };
}
const family = questFamily;
// V0.6 is the immutable identity/reward ledger. A level's ordinal is an ID,
// not its position in the current sequence of thresholds.
export const previousQuestCatalog = [
  family("collector", "Collection", "Cloud Collector", [10, 50, 100], ["collector-10", "collector-50", "collector-100"]),
  ...rarities.map(r => family("rarity-"+r.toLowerCase(), "Collection", r+" Collector", [100], ["rarity-"+r.toLowerCase()])),
  family("explorer", "Pulls", "Cloud Explorer", [10,50,100,250,500], ["pull-veteran-10",null,"pull-veteran-100",null,"pull-veteran-500"]),
  family("lucky-one", "Pulls", "Lucky One", [1], ["lucky-one"]),
  family("duplicates", "Pulls", "Duplicate Magnet", [10,50,100], ["duplicate-magnet-10","duplicate-magnet-50","duplicate-magnet-100"]),
  ...rarities.flatMap(r => {
    const rare = r === "Legendary";
    return [
      family("discover-"+r.toLowerCase(),"Pulls",r+" Discoveries",rare?[1,2,3]:[1,3,5]),
      family("repeat-"+r.toLowerCase(),"Pulls",r+" Echoes",rare?[1,3,10]:[3,10,25]),
    ];
  }),
  family("creations","Creations","Published Upmans",[1,5,10,50],["upman-creator-1",null,"upman-creator-10","upman-creator-50"]),
  family("submissions","Creations","Upman Submittor",[1,10,25],["upman-submitter-1","upman-submitter-10","upman-submitter-25"]),
  family("art","Creations","Artist",[1,10,100],["artist-1","artist-10","artist-100"]),
  family("ocs","Creations","Garticdle OC Creator",[1,5,10]),
  family("first","Stream","First!",[1,5,10,15,25],["first-1",null,"first-10",null,"first-25"]),
  family("check","Stream","Daily Check-in",[1,10,50,100],["checked-in-1","checked-in-10","checked-in-50","checked-in-100"]),
  family("chatter","Community","Cloud Chatter",[50,250,1000,2500,10000]),
  family("regular","Community","Cloud Regular",[5,15,30,100,365]),
  family("voyager","Community","Voice Voyager",[1,10,50,100,500]),
  family("supporter","Community","Cloud Supporter",[5,15,30,75,150]),
  family("party","Community","Party Cloud",[1,5,15,30,50]),
  family("connected","Community","Connected to the Clouds",[1]),
  family("community-rewards","Community","Community Regular",[1,5,15,30,100]),
  family("events","Events","Event Veteran",[1,10,50],["event-veteran-1","event-veteran-10","event-veteran-50"]),
  family("event-collection","Events","Event Collector",[1,10,25],["event-collector-1","event-collector-10","event-collector-25"]),
  family("breach","Cloud Breach","Breach Traveller",[1,5,15]),
  family("classic","Garticdle","Classic Daily",[1,7,30]),
  family("pixel","Garticdle","Pixel Daily",[1,7,30]),
  family("classic-streak","Garticdle","Classic Streak",[3,7,30]),
  family("pixel-streak","Garticdle","Pixel Streak",[3,7,30]),
];

const finalThresholds: Record<string, number[]> = {
  collector: [10,25,50,75,100], explorer: [10,50,100,250,500,1000], duplicates: [10,50,100,250,500],
  "repeat-common": [10,25,50,100,250], "repeat-rare": [5,10,25,50,100],
  "repeat-epic": [3,10,25,50,75], "repeat-mythic": [1,5,10,25,50], "repeat-legendary": [1,3,5,10,25],
  creations: [1,5,10,25,50], submissions: [1,5,10,25,50], art: [1,10,25,50,100], ocs: [1,5,10,25,50],
  check: [1,10,50,100,365], "community-rewards": [1,7,30,100,365], breach: [1,10,50,100,500],
  classic: [1,7,30,100,365], pixel: [1,7,30,100,365], "classic-streak": [3,7,15,30,100], "pixel-streak": [3,7,15,30,100],
};

// Permanent allocations for Lot 4, independent of threshold ordering. Do not
// recycle these numbers when adjusting the catalogue in a future version.
const addedOrdinals: Record<string, Record<number,number>> = {
  collector:{25:4,75:5}, explorer:{1000:6}, duplicates:{250:4,500:5},
  "repeat-common":{50:4,100:5,250:6}, "repeat-rare":{5:4,50:5,100:6}, "repeat-epic":{50:4,75:5},
  "repeat-mythic":{1:4,5:5,50:6}, "repeat-legendary":{5:4,25:5},
  creations:{25:5}, submissions:{5:4,50:5}, art:{25:4,50:5}, ocs:{25:4,50:5}, check:{365:5},
  "community-rewards":{7:6,365:7}, breach:{10:4,50:5,100:6,500:7},
  classic:{100:4,365:5}, pixel:{100:4,365:5}, "classic-streak":{15:4,100:5}, "pixel-streak":{15:4,100:5},
};

const approvedCapsuleRewards:Record<string,number>={"collector:3":10,"rarity-common:1":1,"rarity-rare:1":3,"rarity-epic:1":5,"rarity-mythic:1":10,"rarity-legendary:1":10};

export const questCatalog = previousQuestCatalog.map(family => {
  const thresholds = finalThresholds[family.key];
  if (!thresholds) return family;
  const byTarget = new Map(family.levels.map(level => [level.target, level]));
  const levels = thresholds.map((target, position) => {
    const existing = byTarget.get(target);
    if (existing) return existing;
    // Allocate new IDs strictly above all previous ones; retain the existing
    // reward policy (1 / 5 / 10 by position) without repricing old levels.
    const ordinal = addedOrdinals[family.key]?.[target];
    if(!ordinal||ordinal<=family.levels.length)throw new Error("Missing permanent quest level ID allocation.");
    const fresh = questFamily(family.key, family.category, family.name, Array<number>(ordinal).fill(target)).levels.at(-1)!;
    return { ...fresh, reward: { ...fresh.reward, capsules: position >= 4 ? 10 : position >= 2 ? 5 : 1 } };
  });
  return { ...family, levels };
}).map(family=>({...family,levels:family.levels.map(level=>approvedCapsuleRewards[level.id]===undefined?level:{...level,reward:{...level.reward,capsules:approvedCapsuleRewards[level.id]}})}));

// Retired thresholds remain addressable for existing earned/claimed records,
// but are never awarded for the first time by today's metric.
export const historicalQuestLevels = previousQuestCatalog.flatMap(family => {
  const activeIds = new Set(questCatalog.find(item => item.key === family.key)!.levels.map(level => level.id));
  return family.levels.filter(level => !activeIds.has(level.id)).map(level => ({ ...level, historicalOnly: true }));
});
export const questLevels = [...questCatalog.flatMap(family => family.levels), ...historicalQuestLevels];
