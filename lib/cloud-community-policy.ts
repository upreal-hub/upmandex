export const MAX_ACTIVITY_AGE = 24 * 60 * 60_000;

export function dayFormatter(zone = "Europe/Paris") {
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
  return (time: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(time).map(part => [part.type, part.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  };
}

export function splitCommunityTime(start: number, end: number, day: (time: number) => string) {
  if (end <= start) return [];
  const first = day(start);
  if (first === day(end - 1)) return [{ day: first, start, end }];
  let low = start + 1, high = end - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (day(middle) === first) low = middle + 1;
    else high = middle;
  }
  return [{ day: first, start, end: low }, { day: day(low), start: low, end }];
}

export type CommunityEvent = { kind: "chat" | "voice" | "announcement"; id: string; member: string; start: number; end: number };
const snowflake = /^[1-9]\d{16,19}$/;

export function readCommunityEvent(raw: unknown, now: number): CommunityEvent | null {
  if (!raw || typeof raw !== "object" || Object.keys(raw).length !== 5) return null;
  const { kind, id, member, start, end } = raw as Partial<CommunityEvent>;
  if ((kind !== "chat" && kind !== "voice" && kind !== "announcement") || typeof member !== "string" ||
      !snowflake.test(member) || typeof id !== "string" || typeof start !== "number" || typeof end !== "number" ||
      !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < now - MAX_ACTIVITY_AGE || end > now + 5_000) return null;
  if (kind === "voice") {
    if (!/^[\da-f-]{36}$/i.test(id) || end <= start || end - start > 35_000) return null;
  } else if (!snowflake.test(id) || start !== end) return null;
  return { kind, id, member, start, end };
}
