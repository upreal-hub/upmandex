import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import test from "node:test";
import { NextRequest } from "next/server";
import { compare, dailyAnswer, dailyState, dailyWindow, guessDaily, nextDailyAnswer, previousDate, readProgress, sealProgress } from "./garticdle";
import { searchChoices } from "./garticdle-search";
import { centered, classicVictorySize, parseClue, parseCrop, type Entry } from "./garticdle-fields";

test("Classic victory keeps enough pixels for zoom and both crop orientations", () => {
  assert.equal(classicVictorySize(centered), "thumb");
  assert.equal(classicVictorySize({...centered, zoom: 1.4}), "thumb");
  assert.equal(classicVictorySize({...centered, zoom: 1.5}), "portrait");
  for (const ratio of [0.5, 2]) assert.equal(classicVictorySize({...centered, ratio}), "portrait");
  assert.equal(classicVictorySize(), "portrait");
});

const roster: Entry[] = [
  { id: "fixture-a", name: "Fixture A", creator: "Example", active: true, clues: {species:["Human"], eyes:["Blue"]}, crop:centered, hasPortrait:false },
  { id: "fixture-b", name: "Fixture B", creator: "Other", active: true, clues: {species:["Human","Fairy"], accessories:["None"]}, crop:centered, hasPortrait:false },
  { id: "fixture-c", name: "Fixture C", creator: "Other", active: true, clues: {species:["Fairy"], accessories:["N/A"]}, crop:centered, hasPortrait:false },
];

const secret = "local-test-fixture";
const now = Date.parse("2026-12-01T22:59:59Z");
const origin = "https://example.test";

test("today's saved answer survives new guesses and the next Daily prefers unused OCs", () => {
  const date = dailyWindow(now).date;
  const target = roster[0];
  const initial = dailyState(now, secret, [target], undefined, undefined, target);
  const expanded = dailyState(now, secret, roster, undefined, undefined, target);
  assert.equal(expanded.choices.length, 3);
  assert.equal(initial.answer, null);
  assert.equal(expanded.answer, null);
  const winner = dailyState(now, secret, roster, sealProgress(date, [target.id], secret), undefined, target);
  assert.equal(winner.answer?.id, target.id);
  assert.equal(nextDailyAnswer("2026-12-02", secret, roster, [roster[0].id, roster[1].id])?.id, roster[2].id);
  assert.equal(nextDailyAnswer("2026-12-02", secret, roster, [roster[0].id, roster[1].id, roster[2].id])?.id, roster[2].id);
  const paused = dailyState(now, secret, roster.slice(1), undefined, undefined, null);
  assert.equal(guessDaily(paused, date, roster[1].id), "paused");
  assert.equal(paused.answer, null);
});

test("Paris midnight follows winter and summer time, including DST shifts", () => {
  assert.equal(dailyWindow(now).date, "2026-12-01");
  assert.equal(dailyWindow(now).endsAt, Date.parse("2026-12-01T23:00:00Z"));
  assert.equal(dailyWindow(now + 1000).date, "2026-12-02");
  assert.equal(dailyWindow(Date.parse("2026-03-29T00:00:00Z")).endsAt, Date.parse("2026-03-29T22:00:00Z"));
  assert.equal(dailyWindow(Date.parse("2026-10-24T22:00:00Z")).endsAt, Date.parse("2026-10-25T23:00:00Z"));
});

test("Daily is shared and a cycle contains one turn for every eligible OC", () => {
  const size = dailyState(now, secret, roster).choices.length;
  const ids = Array.from({ length: size }, (_, i) =>
    dailyAnswer(dailyWindow(Date.parse("2026-11-25T12:00:00Z") + i * 86400000).date, secret, roster)!.id);
  assert.equal(new Set(ids).size, size);
  assert.equal(dailyAnswer(dailyWindow(now).date, secret, roster)!.id, dailyAnswer(dailyWindow(now).date, secret, roster)!.id);
});

test("multivalued attributes ignore case, accents, order and duplicates", () => {
  assert.equal(compare(["Café", "Tail", "tail"], ["TAIL", "cafe"]), "exact");
  assert.equal(compare(["Wings", "Horns"], ["Horns"]), "partial");
  assert.equal(compare(["Wings"], ["Horns"]), "different");
  assert.equal(compare(undefined, ["Wings"]), "unknown");
  assert.equal(compare(["Horns"], []), "unknown");
});

test("search preserves homonyms and filters a guessed OC by ID", () => {
  const choices = [{id:"a", name:"Écho", creator:"first"}, {id:"b", name:"Écho", creator:"second"}];
  assert.deepEqual(searchChoices(choices, "echo", []).map(c => c.id), ["a", "b"]);
  assert.deepEqual(searchChoices(choices, "echo", ["a"]).map(c => c.id), ["b"]);
  assert.deepEqual(searchChoices(choices, "second", []).map(c => c.id), ["b"]);
});

test("the public response contains no target metadata and victory ends guessing", () => {
  const initial = dailyState(now, secret, roster);
  const target = dailyAnswer(initial.date, secret, roster)!;
  const wrong = initial.choices.find(c => c.id !== target.id)!;
  assert.equal(initial.answer, null);
  assert.ok(initial.choices.every(c => !("clues" in c)));
  const progress = sealProgress(initial.date, [wrong.id], secret);
  const one = dailyState(now, secret, roster, progress);
  assert.equal(one.answer, null);
  assert.equal(one.attempts[0].choice.id, wrong.id);
  assert.equal(guessDaily(one, one.date, wrong.id), "duplicate");
  assert.deepEqual(readProgress(progress + "x", initial.date, secret), []);
  assert.deepEqual(dailyState(now + 1000, secret, roster, progress).attempts, []);
  const winner = dailyState(now, secret, roster, sealProgress(initial.date, [wrong.id, target.id], secret));
  assert.equal(winner.answer?.id, target.id);
  assert.equal(winner.attempts.at(-1)?.correct, true);
  assert.equal(guessDaily(winner, winner.date, wrong.id), "finished");
});

test("V2 supports unknown, confirmed absence, inapplicable and multivalue traits", () => {
  assert.deepEqual(parseClue("grey, Blue, gray"), ["Blue","Gray"]);
  assert.deepEqual(parseClue("Unknown"), []);
  assert.equal(compare(parseClue("None"),parseClue("N/A")), "different");
  assert.equal(compare(parseClue("None"),parseClue("Unknown")), "unknown");
  assert.equal(compare(parseClue("Clouds, Crown"),parseClue("Crown")), "partial");
  assert.deepEqual(parseCrop({x:900,y:-900,zoom:0,ratio:1}), {x:200,y:-200,zoom:1,ratio:1});
  const day=dailyWindow(now).date;
  const practice=sealProgress(day+":fixture-b",["fixture-b"],secret);
  assert.equal(dailyState(now,secret,roster,practice,"fixture-b").answer?.id,"fixture-b");
  assert.equal(dailyState(now,secret,roster,practice).answer,null);
  assert.deepEqual(dailyState(now,secret,[]).choices,[]);
});

test("existing PRIVATE proxy guards the game page and API", async t => {
  const vars = { AUTH_SECRET: secret, AUTH_URL: origin, UPMANDEX_PRIVATE_ACCESS: "1",
    DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/fixture" };
  const saved = Object.fromEntries(Object.keys(vars).map(key => [key, process.env[key]]));
  Object.assign(process.env, vars);
  type Resolve = (specifier: string, context: object) => object;
  const { registerHooks } = nodeModule as typeof nodeModule & {
    registerHooks(options: { resolve: (specifier: string, context: object, next: Resolve) => object }): { deregister(): void };
  };
  const hook = registerHooks({ resolve(specifier, ctx, next) {
    return next(specifier === "server-only" ? "next/dist/compiled/server-only/empty.js" : specifier, ctx);
  } });
  t.after(() => {
    hook.deregister();
    for (const [k,v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });
  const { prisma } = await import("./prisma");
  const original = prisma.$queryRaw;
  prisma.$queryRaw = (async () => [{ status: "PRIVATE", version: 0 }]) as typeof prisma.$queryRaw;
  t.after(() => { prisma.$queryRaw = original; });
  const { proxy } = await import("../proxy");
  const page = await proxy(new NextRequest(origin + "/garticdle"));
  assert.equal(page?.status, 307);
  assert.equal(new URL(page!.headers.get("location")!).pathname, "/waiting");
  const api = await proxy(new NextRequest(origin + "/api/garticdle"));
  assert.equal(api?.status, 401);
});

test("Leaderboard fallback day crosses months, years and DST changes", () => {
  assert.equal(previousDate("2026-12-19"), "2026-12-18");
  assert.equal(previousDate("2027-01-01"), "2026-12-31");
  assert.equal(previousDate("2026-03-30"), "2026-03-29");
  assert.equal(previousDate("2026-10-26"), "2026-10-25");
  assert.equal(previousDate(dailyWindow(Date.parse("2026-12-18T23:07:00Z")).date), "2026-12-18");
});
