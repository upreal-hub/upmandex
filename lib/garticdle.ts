import { createHmac, timingSafeEqual } from "node:crypto";
import { fieldKeys, type Entry, type Crop } from "./garticdle-fields";
import { normalize } from "./garticdle-search";

export const categories = ["creator", ...fieldKeys] as const;
export type Character = Entry;
export type Choice = Pick<Character, "id" | "name" | "creator"> & { crop?: Crop; hasPortrait?: boolean; rev?: string };
export type Match = "exact" | "partial" | "different" | "unknown";
export type Attempt = { choice: Choice; cells: { values: string[]; match: Match }[]; correct: boolean };
export type DailyState = { date: string; number: number; endsAt: number; choices: Choice[]; attempts: Attempt[]; answer: Choice | null; paused?: boolean; elapsedMs?: number | null; hasImage?: boolean };

const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const dayMs = 86_400_000;
const dayOne = Date.parse("2026-11-25");

export function choice({ id, name, creator, crop, hasPortrait, rev }: Character): Choice {
  return { id, name, creator, crop: hasPortrait ? crop : undefined, hasPortrait, rev: hasPortrait ? rev : undefined };
}

export function parisDate(now: number) {
  return paris.format(now);
}

export function dailyWindow(now: number) {
  const date = parisDate(now);
  let start = now;
  let end = now + 26 * 3_600_000;
  while (end - start > 1) {
    const middle = Math.floor((start + end) / 2);
    if (parisDate(middle) === date) start = middle;
    else end = middle;
  }
  return { date, number: 1 + Math.round((Date.parse(date) - dayOne) / dayMs), endsAt: end };
}

// Leaderboards fall back to the finished day while the new one is still empty.
export const previousDate = (date: string) => new Date(Date.parse(date) - dayMs).toISOString().slice(0, 10);

function mac(secret: string, domain: string, value: string) {
  return createHmac("sha256", secret).update("garticdle:v1:" + domain + ":" + value).digest("base64url");
}

export function dailyAnswer(date: string, secret: string, roster: Character[]) {
  if (!roster.length) return undefined;
  const day = Math.round((Date.parse(date) - dayOne) / dayMs);
  const cycle = Math.floor(day / roster.length);
  // Shuffle each cycle independently so one completed cycle doesn't disclose the next.
  const order = roster.map(character => ({ character, key: mac(secret, "daily", cycle + ":" + character.id) }))
    .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  return order[((day % order.length) + order.length) % order.length].character;
}

export function nextDailyAnswer(date: string, secret: string, roster: Character[], history: string[]) {
  const lastSeen = new Map<string, number>();
  history.forEach((id, index) => { if (!lastSeen.has(id)) lastSeen.set(id, index); });
  const oldest = Math.max(...roster.map(oc => lastSeen.get(oc.id) ?? Infinity));
  return dailyAnswer(date, secret, roster.filter(oc => (lastSeen.get(oc.id) ?? Infinity) === oldest));
}

export function compare(guess?: string[], answer?: string[]): Match {
  if (!guess?.length || !answer?.length) return "unknown";
  const wanted = new Set(answer.map(normalize));
  const given = new Set(guess.map(normalize));
  const overlap = [...given].filter(value => wanted.has(value)).length;
  if (overlap === wanted.size && overlap === given.size) return "exact";
  return overlap ? "partial" : "different";
}

export function attempt(guess: Character, answer: Character): Attempt {
  return {
    choice: choice(guess),
    correct: guess.id === answer.id,
    cells: categories.map(category => {
      const values = category === "creator" ? [guess.creator] : guess.clues[category];
      const target = category === "creator" ? [answer.creator] : answer.clues[category];
      return { values: values ?? [], match: compare(values, target) };
    }),
  };
}

export function sealProgress(date: string, guesses: string[], secret: string) {
  const payload = date + "." + guesses.join(",");
  return payload + "." + mac(secret, "progress", payload);
}

export function readProgress(value: string | undefined, date: string, secret: string): string[] {
  if (!value || value.length > 3000) return [];
  const [savedDate, raw, signature, extra] = value.split(".");
  if (savedDate !== date || raw === undefined || !signature || extra !== undefined) return [];
  const expected = Buffer.from(mac(secret, "progress", savedDate + "." + raw));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return [];
  const ids = raw ? raw.split(",") : [];
  return new Set(ids).size === ids.length && ids.every(id => /^[A-Za-z0-9_-]{1,24}$/.test(id)) ? ids : [];
}

export function dailyState(now: number, secret: string, roster: Character[], progress?: string, practice?: string, fixed?: Character | null): DailyState {
  const window = dailyWindow(now);
  const target = practice ? roster.find(oc => oc.id === practice) : fixed === undefined ? dailyAnswer(window.date, secret, roster) : fixed;
  const byId = new Map(roster.map(oc => [oc.id, oc]));
  const choices = roster.map(choice).sort((a,b) => a.name.localeCompare(b.name) || a.creator.localeCompare(b.creator));
  const attempts = [];
  for (const id of readProgress(progress, window.date + (practice ? ":" + practice : ""), secret)) {
    const guess = target?.id === id ? target : byId.get(id);
    if (!target) break;
    if (!guess) continue;
    const row = attempt(guess, target);
    attempts.push(row);
    if (row.correct) break;
  }
  return { ...window, choices, attempts, answer: target && attempts.at(-1)?.correct ? choice(target) : null, ...(fixed === null ? { paused: true } : {}) };
}

export function guessDaily(current: DailyState, date: unknown, id: unknown) {
  if (current.date !== date) return "new-day";
  if (current.paused) return "paused";
  if (current.answer) return "finished";
  if (typeof id !== "string" || !current.choices.some(oc => oc.id === id)) return "invalid";
  if (current.attempts.some(row => row.choice.id === id)) return "duplicate";
  return [...current.attempts.map(row => row.choice.id), id];
}
