const stableId = /^[a-zA-Z0-9_-]{1,100}$/;
const discordId = /^[1-9]\d{16,19}$/;
export const adminScopes = ["homepage","discord","announcements","events","rewards","breach","quests","quest-families","settings","cosmetics"] as const;
export type AdminScope = typeof adminScopes[number];
export const recordKey = /^[a-zA-Z0-9:_-]{1,120}$/;

const text = (value: unknown, length: number) => typeof value === "string" && value.trim().length > 0 && value.length <= length;
const integer = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const ids = (value: unknown, pattern: RegExp, limit = 100) => Array.isArray(value) && value.length <= limit &&
  value.every(id => typeof id === "string" && pattern.test(id)) && new Set(value).size === value.length;
const instant = (value: unknown) => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
const flag = (value: unknown) => typeof value === "boolean";

export function parseAdminRecord(scope: AdminScope, input: unknown): Record<string, string | boolean | number | string[] | number[]> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const x = input as Record<string, unknown>;
  const exact = (keys: string[]) => Object.keys(x).length === keys.length && keys.every(key => Object.hasOwn(x,key));
  let valid = false;
  switch (scope) {
    case "homepage":
      valid = exact(["title","body","visible"]) && text(x.title,100) && text(x.body,8000) && flag(x.visible);
      break;
    case "discord":
      valid = exact(["chatChannels","voiceChannels","excludedChannels","announcements","chatMessages","chatMinutes","voiceMinutes","announcementRequired"]) &&
        [x.chatChannels,x.voiceChannels,x.excludedChannels,x.announcements].every(list=>ids(list,discordId)) &&
        integer(x.chatMessages,1,1000) && integer(x.chatMinutes,1,1439) && integer(x.voiceMinutes,1,1439) && flag(x.announcementRequired);
      break;
    case "announcements":
      valid = exact(["title","body","destination","published","startsAt","endsAt","pinned","eligible","channelId"]) &&
        text(x.title,100) && text(x.body,x.destination==="site"?8000:4096) && ["site","discord","both"].includes(String(x.destination)) &&
        [x.published,x.pinned,x.eligible].every(flag) && instant(x.startsAt) && instant(x.endsAt) &&
        String(x.startsAt)<String(x.endsAt) &&
        (x.destination==="site" ? x.channelId==="" && !x.eligible : typeof x.channelId==="string" && discordId.test(x.channelId));
      break;
    case "events":
      valid = exact(["title","body","startsAt","endsAt","participants","capsules"]) && text(x.title,100) && text(x.body,8000) &&
        instant(x.startsAt) && instant(x.endsAt) && String(x.startsAt)<String(x.endsAt) &&
        ids(x.participants,stableId,40) && integer(x.capsules,0,10);
      break;
    case "rewards":
      valid = exact(["dailyAmount","firstAmount","firstEnabled"]) &&
        integer(x.dailyAmount,1,1000) && integer(x.firstAmount,1,1000) && flag(x.firstEnabled);
      break;
    case "breach":
      valid = exact(["paused","message"]) && flag(x.paused) && text(x.message,1000);
      break;
    case "quests":
      valid = exact(["target","capsules"]) && integer(x.target,1,1000000000) && [1,3,5,10].includes(x.capsules as number);
      break;
    case "quest-families":
      valid = exact(["name","metric","thresholds","capsules"]) && text(x.name,100) && text(x.metric,100) &&
        Array.isArray(x.thresholds) && Array.isArray(x.capsules) && x.thresholds.length>0 && x.thresholds.length<=10 &&
        x.thresholds.length===x.capsules.length &&
        x.thresholds.every((target,i,list)=>integer(target,1,1000000000)&&(i===0||target>list[i-1])) &&
        x.capsules.every(value=>[1,3,5,10].includes(value));
      break;
    case "settings":
      valid = exact(["siteTitle","supportMessage"]) && text(x.siteTitle,100) &&
        typeof x.supportMessage==="string" && x.supportMessage.length<=1000;
      break;
    case "cosmetics":
      valid = exact(["name","color","description"]) && text(x.name,100) && text(x.description,500) &&
        typeof x.color==="string" && /^#[0-9a-f]{6}$/i.test(x.color);
      break;
  }
  if (!valid) return null;
  const record = x as Record<string, string | boolean | number | string[] | number[]>;
  if (scope === "announcements" || scope === "events") {
    return { ...record, startsAt: new Date(String(record.startsAt)).toISOString(),
      endsAt: new Date(String(record.endsAt)).toISOString() };
  }
  return record;
}
