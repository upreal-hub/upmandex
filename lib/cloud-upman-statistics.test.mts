import assert from "node:assert/strict";
import * as nodeModule from "node:module";

type Resolve = (specifier: string, context: object) => object;
type Load = (url: string, context: object) => object;
const { registerHooks } = nodeModule as typeof nodeModule & {
  registerHooks(hooks: {
    resolve(specifier: string, context: object, next: Resolve): object;
    load(url: string, context: object, next: Load): object;
  }): { deregister(): void };
};
import test from "node:test";

test("Cloud Upman uses only public data and never selects Daily answers", async t => {
  const symbol = Symbol.for("cloud-upman-stats-fixture");
  const secret = "local-cloud-upman-fixture-secret-only";
  const previous = process.env.CLOUD_UPMAN_API_SECRET;
  const mew = process.env.UPMANDEX_MEW_RUNTIME_ENABLED;
  process.env.CLOUD_UPMAN_API_SECRET = secret;
  process.env.UPMANDEX_MEW_RUNTIME_ENABLED = "0";
  let linked = true, light = true, fail = false, calls = 0;
  const person = { id: "p1", displayName: "Cloud Fixture", equippedTitleAchievementKey: null, isPublic: true };
  const prisma = {
    user: { findUnique: async () => linked ? { id: "u1", twitchUserId: "123", avatar: null, person,
      discordLinkedPersonId: person.id, discordLinkedSince: new Date(0) } : null },
    garticdleRun: { findMany: async ({ where, select }: { where: { player: string }; select: object }) => {
      calls++;
      assert.equal(where.player, "123");
      assert.deepEqual(Object.keys(select).sort(), ["attempts", "date", "mode", "wonAt"]);
      if (fail) throw new Error("offline");
      return [];
    } },
    upman: { groupBy: async ({ where }: { where: object }) => {
      assert.deepEqual(where, { dexVisibility: "PUBLIC", rarity: { not: "Secret" } });
      return [{ rarity: "Rare", _count: { _all: 20 } }];
    } },
    inventory: { findMany: async ({ where }: { where: { userId: string; upman: unknown } }) => {
      assert.deepEqual(where, { userId: "u1", upman: { dexVisibility: "PUBLIC", rarity: { not: "Secret" } } });
      return Array.from({ length: 19 }, () => ({ upman: { name: "Visible", slug: "visible", rarity: "Rare" } }));
    } },
  };
  Reflect.set(globalThis, symbol, { prisma, isSitePrivate: async () => !light });
  const aliases = new Map([["@/lib/prisma", "prisma"], ["@/lib/site-publication", "isSitePrivate"]]);
  const hook = registerHooks({
    resolve(s, c, n) {
      const key = aliases.get(s);
      return key ? { url: "data:cloud-fixture," + key, shortCircuit: true }
        : n(s === "server-only" ? "next/dist/compiled/server-only/empty.js" : s, c);
    },
    load(url, c, n) {
      if (!url.startsWith("data:cloud-fixture,")) return n(url, c);
      const key = url.split(",")[1];
      return { format: "module", source: `export const ${key}=globalThis[Symbol.for("cloud-upman-stats-fixture")].${key};`, shortCircuit: true };
    },
  });
  t.after(() => {
    hook.deregister();
    Reflect.deleteProperty(globalThis, symbol);
    if (previous === undefined) delete process.env.CLOUD_UPMAN_API_SECRET;
    else process.env.CLOUD_UPMAN_API_SECRET = previous;
    if (mew === undefined) delete process.env.UPMANDEX_MEW_RUNTIME_ENABLED;
    else process.env.UPMANDEX_MEW_RUNTIME_ENABLED = mew;
  });
  const { POST } = await import("../app/api/cloud-upman/profile/route");
  const { dailySummary } = await import("./cloud-upman-statistics");
  const invoke = (view: string, authorized = true) => POST(new Request("http://localhost/api/cloud-upman/profile", {
    method: "POST", headers: authorized ? { authorization: "Bearer " + secret } : {},
    body: JSON.stringify({ discordUserId: "123456789012345678", view }),
  }));
  assert.equal((await invoke("garticdle", false)).status, 401);
  assert.equal((await invoke("invalid")).status, 400);
  linked = false;
  assert.deepEqual(await (await invoke("garticdle")).json(), { linked: false });
  linked = true;
  person.isPublic = false;
  assert.deepEqual(await (await invoke("garticdle")).json(), { linked: true, profile: null });
  person.isPublic = true;
  light = false;
  assert.deepEqual(await (await invoke("garticdle")).json(), { linked: true, profile: null });
  assert.equal(calls, 0);
  light = true;
  const daily = (await (await invoke("garticdle")).json()).stats;
  assert.deepEqual(daily.classic, { played: 0, wins: 0, rate: null, streak: 0, best: 0, average: null });
  const summary = dailySummary([
    { date: "2026-12-07", mode: "classic", wonAt: new Date(), attempts: 2 },
    { date: "2026-12-08", mode: "classic", wonAt: new Date(), attempts: 6 },
    { date: "2026-12-09", mode: "classic", wonAt: null, attempts: 0 },
    { date: "2026-12-09", mode: "pixel", wonAt: new Date(), attempts: 3 },
  ], "2026-12-09");
  assert.deepEqual(summary.classic, { played: 3, wins: 2, rate: 67, streak: 2, best: 2, average: 4 });
  assert.equal(summary.pixel.wins, 1);
  const large = (await (await invoke("collection")).json()).stats;
  assert.equal(large.owned, 19);
  assert.equal(large.percent, 95);
  assert.ok(!large.rarities.some((r: { rarity: string }) => r.rarity === "Secret"));
  fail = true;
  assert.equal((await (await invoke("garticdle")).json()).stats, null);
});
