import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import test from "node:test";
import type { Prisma } from "@/app/generated/prisma/client";

// The project uses Node 20 type definitions. This test runs under Node 24.
type Resolve = (specifier: string, context: object) => object;
const { registerHooks } = nodeModule as typeof nodeModule & {
  registerHooks(options: { resolve: (specifier: string, context: object, next: Resolve) => object }):
    { deregister(): void };
};
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === "server-only" ? "next/dist/compiled/server-only/empty.js" : specifier, context);
  },
});
const resolver = import("./twitch-identity").finally(() => hook.deregister());

const identity = { twitchUserId: "12345", twitchLogin: "newlogin", displayName: "New Login" };

test("unchanged stable identity and linked Person need just one lookup", async () => {
  const { resolveTwitchIdentity } = await resolver;
  let lookups = 0;
  const tx = {
    user: {
      findUnique: async () => {
        lookups++;
        return { ...identity, id: "internal", role: "USER", person: { id: "existing-person" } };
      },
      update: () => assert.fail("Unchanged identity must not be written"),
    },
  } as unknown as Prisma.TransactionClient;
  assert.equal((await resolveTwitchIdentity(tx, identity)).status, "resolved");
  assert.equal(lookups, 1);
});

function fixture(linkedId: string | null, role: "USER" | "ADMIN", login = identity.twitchLogin) {
  const row = { id: "internal", twitchUserId: linkedId, twitchLogin: login, role };
  const updates: unknown[] = [];
  const tx = {
    person: {
      findUnique: async () => ({ id: "existing-person" }),
      createMany: () => assert.fail("An existing profile must be preserved"),
    },
    user: {
      findUnique: async ({ where }: { where: { twitchUserId?: string; twitchLogin?: string } }) =>
        (where.twitchUserId ? where.twitchUserId === row.twitchUserId : where.twitchLogin === row.twitchLogin)
          ? row : null,
      update: async (input: { data: typeof identity }) => {
        updates.push(input);
        return { ...row, ...input.data };
      },
    },
  } as unknown as Prisma.TransactionClient;
  return { tx, updates };
}

test("a Twitch rename retains the existing account by stable ID", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const { tx, updates } = fixture("12345", "ADMIN", "oldlogin");
  const result = await resolveTwitchIdentity(tx, identity);
  assert.equal(result.status, "resolved");
  assert.equal(result.status === "resolved" && result.user.id, "internal");
  assert.equal(updates.length, 1);
});

test("a new OAuth identity creates one viewer and subsequent callbacks reuse it", async () => {
  const { resolveTwitchIdentity } = await resolver;
  let row: (typeof identity & { id: string; role: "USER" }) | null = null;
  let creates = 0;
  const profiles: { userId: string; displayName: string }[] = [];
  const tx = {
    person: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        profiles.find(profile => profile.userId === where.userId),
      createMany: async ({ data, skipDuplicates }: { data: typeof profiles; skipDuplicates: boolean }) => {
        assert.equal(skipDuplicates, true);
        profiles.push(...data);
      },
    },
    user: {
      findUnique: async ({ where }: { where: { twitchUserId?: string; twitchLogin?: string } }) =>
        row && (where.twitchUserId === row.twitchUserId || where.twitchLogin === row.twitchLogin) ? row : null,
      create: async ({ data }: { data: typeof identity & { role?: string } }) => {
        assert.equal(data.role, undefined);
        creates++;
        row = { ...data, id: "new-internal-id", role: "USER" };
        return row;
      },
      update: async () => row,
    },
  } as unknown as Prisma.TransactionClient;
  assert.equal((await resolveTwitchIdentity(tx, identity)).status, "resolved");
  const second = await resolveTwitchIdentity(tx, identity);
  assert.equal(second.status === "resolved" && second.user.id, "new-internal-id");
  assert.equal(creates, 1);
  assert.deepEqual(profiles, [{ userId: "new-internal-id", displayName: identity.displayName }]);
});

test("a returning Twitch account without a Person gets its own profile by internal ID", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const { tx } = fixture(identity.twitchUserId, "USER", "previous-login");
  const inserts: unknown[] = [];
  const returningTx = { ...tx, person: {
    findUnique: async () => inserts.length ? { id: "created-person" } : null,
    createMany: async (input: unknown) => { inserts.push(input); },
  } } as unknown as Prisma.TransactionClient;

  assert.equal((await resolveTwitchIdentity(returningTx, identity)).status, "resolved");
  assert.deepEqual(inserts, [{
    data: [{ userId: "internal", displayName: identity.displayName }],
    skipDuplicates: true,
  }]);
});

test("an existing session repairs only its own account and leaves existing profiles intact", async () => {
  const { ensurePersonForTwitchSession } = await resolver;
  const profiles = new Map([["linked-user", { id: "original-person", title: "Keep me" }]]);
  const users = new Map([["12345", "missing-user"], ["67890", "linked-user"]]);
  const original = profiles.get("linked-user");
  let attempts = 0;
  const tx = {
    user: {
      findUnique: async ({ where }: { where: { twitchUserId: string } }) => {
        const id = users.get(where.twitchUserId);
        return id ? { id, displayName: "Same display name", person: profiles.get(id) } : null;
      },
    },
    person: {
      findUnique: async ({ where }: { where: { userId: string } }) => profiles.get(where.userId) ?? null,
      createMany: async ({ data: [person], skipDuplicates }: {
        data: [{ userId: string; displayName: string }];
        skipDuplicates: boolean;
      }) => {
        assert.equal(skipDuplicates, true);
        assert.deepEqual(person, { userId: "missing-user", displayName: "Same display name" });
        attempts++;
        if (!profiles.has(person.userId)) profiles.set(person.userId, { id: "new-person", title: "" });
      },
    },
  } as unknown as Prisma.TransactionClient;

  assert.equal(await ensurePersonForTwitchSession(tx, "Same display name"), null);
  assert.equal(await ensurePersonForTwitchSession(tx, "11111"), null);
  assert.equal((await ensurePersonForTwitchSession(tx, "67890"))?.person.id, "original-person");
  assert.equal(attempts, 0);
  assert.deepEqual((await Promise.all([
    ensurePersonForTwitchSession(tx, "12345"),
    ensurePersonForTwitchSession(tx, "12345"),
  ])).map(linked => linked?.person.id), ["new-person", "new-person"]);
  assert.equal(profiles.size, 2);
  assert.equal(profiles.get("linked-user"), original);
  const previousAttempts = attempts;
  assert.equal((await ensurePersonForTwitchSession(tx, "12345"))?.person.id, "new-person");
  assert.equal(attempts, previousAttempts);
});

test("a skipped insert without a verifiable Person cannot complete sign-in", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const { tx } = fixture(identity.twitchUserId, "USER");
  const transaction = { ...tx, person: {
    findUnique: async () => null,
    createMany: async () => ({ count: 0 }),
  } } as unknown as Prisma.TransactionClient;

  await assert.rejects(resolveTwitchIdentity(transaction, identity), /Person link could not be verified/);
});

test("legacy login-only users and mismatched stable IDs require manual verification", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const historical = fixture(null, "USER");
  assert.equal((await resolveTwitchIdentity(historical.tx, identity)).status, "identity-conflict");
  assert.deepEqual(historical.updates, []);
  const conflict = fixture("99999", "USER");
  assert.equal((await resolveTwitchIdentity(conflict.tx, identity)).status, "identity-conflict");
  assert.equal(conflict.updates.length, 0);
});

test("a historical admin cannot bind by login alone", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const { tx, updates } = fixture(null, "ADMIN");
  const old = process.env.UPMANDEX_ADMIN_TWITCH_ID;
  try {
    delete process.env.UPMANDEX_ADMIN_TWITCH_ID;
    assert.equal((await resolveTwitchIdentity(tx, identity)).status, "identity-conflict");
    assert.equal(updates.length, 0);
    process.env.UPMANDEX_ADMIN_TWITCH_ID = identity.twitchUserId;
    assert.equal((await resolveTwitchIdentity(tx, identity)).status, "resolved");
  } finally {
    if (old === undefined) delete process.env.UPMANDEX_ADMIN_TWITCH_ID;
    else process.env.UPMANDEX_ADMIN_TWITCH_ID = old;
  }
});

test("diagnosing linked or historical administrators does not change identity resolution", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const linked = fixture('12345', 'ADMIN');
  const stages: string[] = [];
  assert.equal((await resolveTwitchIdentity(linked.tx, identity, stage => stages.push(stage))).status, 'resolved');
  assert.deepEqual(stages, ['owner-admin-verified']);
  const historical = fixture(null, 'ADMIN');
  const old = process.env.UPMANDEX_ADMIN_TWITCH_ID;
  try {
    delete process.env.UPMANDEX_ADMIN_TWITCH_ID;
    assert.equal((await resolveTwitchIdentity(historical.tx, identity, stage => stages.push(stage))).status, 'identity-conflict');
    assert.equal(stages.at(-1), 'owner-admin-not-linked');
    assert.equal(historical.updates.length, 0);
  } finally { if (old === undefined) delete process.env.UPMANDEX_ADMIN_TWITCH_ID; else process.env.UPMANDEX_ADMIN_TWITCH_ID = old; }
});

test("an occupied login cannot move a stable account or its inventory to another row", async () => {
  const { resolveTwitchIdentity } = await resolver;
  const tx = {
    user: {
      findUnique: async ({ where }: { where: { twitchUserId?: string } }) => where.twitchUserId
        ? { id: "original", twitchUserId: "12345", twitchLogin: "oldlogin", role: "USER" }
        : { id: "occupied", twitchUserId: null, twitchLogin: "newlogin", role: "USER" },
      update: () => assert.fail("A collision must not trigger an update"),
      create: () => assert.fail("A collision must not create an account"),
    },
  } as unknown as Prisma.TransactionClient;
  assert.deepEqual(await resolveTwitchIdentity(tx, identity), { status: "identity-conflict" });
});
