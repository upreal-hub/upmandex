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
import { NextRequest } from "next/server";

test("Discord linking, conflicts, session binding, revocation and bot projection", async context => {
  const origin = "http://localhost:3000";
  const clientId = "123456789012345678";
  const discordId = "234567890123456789";
  const secret = "local-fixture-cloudupman-secret-1234";
  const flags = {
    DISCORD_CLIENT_ID: clientId, DISCORD_CLIENT_SECRET: "fixture-oauth-only",
    DISCORD_REDIRECT_URI: origin + "/api/discord/link/callback", CLOUD_UPMAN_API_SECRET: secret,
    UPMANDEX_MEW_RUNTIME_ENABLED: "0",
  };
  for (const [key, value] of Object.entries(flags)) {
    const previous = process.env[key];
    process.env[key] = value;
    context.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  const users = ["111", "222"].map((id, i) => ({
    id, twitchUserId: id, discordUserId: null as string | null, discordLinkState: null as string | null,
    discordLinkExpiresAt: null as Date | null, collection: ["keep"], avatar: "https://example.test/avatar.png",
    person: { id: "p" + i, displayName: "Same name", isPublic: true, achievements: ["keep"] },
  }));
  let session: typeof users[number] | null = null;
  type Filter = {
    twitchUserId?: string; person?: { is: { id: string } }; discordUserId?: string | null;
    discordLinkState?: string; discordLinkExpiresAt?: { gt: Date };
  };
  const lookup = (where: Filter) => users.find(u =>
    (!where.twitchUserId || u.twitchUserId === where.twitchUserId) &&
    (!where.person || u.person.id === where.person.is.id) &&
    (!Object.hasOwn(where, "discordUserId") || where.discordUserId === u.discordUserId) &&
    (!where.discordLinkState || where.discordLinkState === u.discordLinkState) &&
    (!where.discordLinkExpiresAt || Boolean(u.discordLinkExpiresAt && u.discordLinkExpiresAt > where.discordLinkExpiresAt.gt)));
  const symbol = Symbol.for("discord-link-fixtures");
  let prismaFixture: object;
  Reflect.set(globalThis, symbol, {
    auth: async () => session ? { user: { twitchUserId: session.twitchUserId, personId: session.person.id } } : null,
    isSitePrivate: async () => false,
    prisma: { user: {
      findFirst: async ({ where }: { where: Filter }) => lookup(where),
      findUnique: async ({ where }: { where: Filter }) => lookup(where),
      updateMany: async ({ where, data }: { where: Filter; data: Partial<typeof users[number]> }) => {
        const user = lookup(where);
        if (!user) return { count: 0 };
        if (data.discordUserId && users.some(other => other !== user && other.discordUserId === data.discordUserId)) {
          throw Object.assign(new Error("unique Discord ID"), { code: "P2002" });
        }
        Object.assign(user, data);
        return { count: 1 };
      },
    }, person: { updateMany: async () => ({ count: 1 }) },
      $transaction: async (run: (fixture: object) => unknown) => run(prismaFixture),
    },
  });
  prismaFixture = Reflect.get(globalThis, symbol).prisma;
  const aliases = new Map([["@/auth", "auth"], ["@/lib/prisma", "prisma"], ["@/lib/site-publication", "isSitePrivate"]]);
  const hook = registerHooks({
    resolve(s, c, next) {
      const key = aliases.get(s);
      return key ? { url: "data:discord-test," + key, shortCircuit: true }
        : next(s === "server-only" ? "next/dist/compiled/server-only/empty.js" : s, c);
    },
    load(url, c, next) {
      if (!url.startsWith("data:discord-test,")) return next(url, c);
      const name = url.split(",")[1];
      return { format: "module", shortCircuit: true,
        source: `export const ${name}=globalThis[Symbol.for("discord-link-fixtures")].${name};` };
    },
  });
  context.after(() => { hook.deregister(); Reflect.deleteProperty(globalThis, symbol); });
  const { POST: start } = await import("../app/api/discord/link/route");
  const { GET: callback } = await import("../app/api/discord/link/callback/route");
  const { POST: bot } = await import("../app/api/cloud-upman/profile/route");
  let nickname = "first";
  context.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url.endsWith("/oauth2/token")) {
      assert.equal((options.body as URLSearchParams).get("client_secret"), "fixture-oauth-only");
      return Response.json({ access_token: "fixture-user-token", token_type: "Bearer" });
    }
    assert.equal(url, "https://discord.com/api/v10/users/@me");
    return Response.json({ id: discordId, username: nickname });
  });
  function form(intent: string, from = origin) {
    return new Request(origin + "/api/discord/link", { method: "POST", headers: { origin: from }, body: new URLSearchParams({ intent }) });
  }
  async function begin() {
    const result = await start(form("connect"));
    const url = new URL(result.headers.get("location")!);
    assert.equal(url.searchParams.get("scope"), "identify");
    return url.searchParams.get("state")!;
  }
  function finish(state: string, query = "code=test", cookie = state) {
    return callback(new NextRequest(origin + "/api/discord/link/callback?state=" + state + "&" + query,
      { headers: { cookie: "upmandex-discord-link=" + cookie } }));
  }
  const status = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("status");
  const find = (bearer?: string) => bot(new Request(origin + "/api/cloud-upman/profile", { method: "POST",
    headers: bearer ? { authorization: "Bearer " + bearer } : {}, body: JSON.stringify({ discordUserId: discordId }) }));

  assert.equal((await start(form("connect"))).status, 401);
  assert.equal((await find()).status, 401);
  session = users[0];
  assert.equal((await start(form("connect", "https://external.test"))).status, 403);
  const denied = await begin();
  assert.equal(status(await finish(denied, "error=access_denied")), "denied");
  assert.equal(users[0].discordUserId, null);
  const original = await begin();
  assert.equal(status(await finish(original, "code=test", "wrong")), "expired");
  session = users[1];
  assert.equal(status(await finish(original)), "expired");
  session = users[0];
  assert.equal(status(await finish(original)), "connected");
  assert.equal(status(await finish(original)), "expired");
  assert.equal(status(await start(form("connect"))), "already-linked");
  assert.deepEqual(await (await find(secret)).json(), { linked: true,
    profile: { displayName: "Same name", avatar: "https://example.test/avatar.png", path: "/people/p0" } });
  users[0].person.isPublic = false;
  assert.deepEqual(await (await find(secret)).json(), { linked: true, profile: null });
  session = users[1];
  assert.equal(status(await finish(await begin())), "already-linked");
  assert.equal(users[1].discordUserId, null);
  session = users[0];
  assert.equal(status(await start(form("disconnect"))), "disconnected");
  assert.deepEqual(await (await find(secret)).json(), { linked: false });
  nickname = "renamed";
  const first = await begin();
  const second = await begin();
  assert.deepEqual((await Promise.all([finish(first), finish(second), finish(second)])).map(status).sort(),
    ["connected", "expired", "expired"]);
  assert.equal(users[0].discordUserId, discordId);
  assert.deepEqual(users.map(user => [user.collection, user.person.achievements]), [[["keep"], ["keep"]], [["keep"], ["keep"]]]);
});
