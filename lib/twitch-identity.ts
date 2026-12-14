import "server-only";

import type { Prisma } from "@/app/generated/prisma/client";

export type TwitchIdentityInput = {
  twitchUserId: string;
  twitchLogin: string;
  displayName: string;
  avatar?: string | null;
};

export type TwitchIdentityResolution =
  | {
      status: "resolved";
      user: { id: string; twitchLogin: string; twitchUserId: string | null };
    }
  | { status: "identity-conflict" };

async function insertPersonProfile(tx: Prisma.TransactionClient, userId: string, displayName: string) {
  await tx.person.createMany({
    data: [{ userId, displayName }],
    skipDuplicates: true,
  });
  const person = await tx.person.findUnique({ where: { userId }, select: { id: true } });
  if (!person) throw new Error("Person link could not be verified");
  return person;
}

async function ensurePersonProfile(tx: Prisma.TransactionClient, userId: string, displayName: string) {
  const person = await tx.person.findUnique({ where: { userId }, select: { id: true } });
  return person ?? await insertPersonProfile(tx, userId, displayName);
}

export async function readTwitchSessionPerson(tx: Prisma.TransactionClient, twitchUserId: string) {
  if (!/^[1-9]\d{0,29}$/.test(twitchUserId)) return null;

  return tx.user.findUnique({
    where: { twitchUserId },
    select: { id: true, displayName: true, role: true, person: { select: { id: true } } },
  });
}

export async function ensurePersonForTwitchSession(tx: Prisma.TransactionClient, twitchUserId: string) {
  const user = await readTwitchSessionPerson(tx, twitchUserId);
  if (!user) return null;
  const person = user.person ?? await insertPersonProfile(tx, user.id, user.displayName);
  return { ...user, person };
}

const RETRYABLE_IDENTITY_ERRORS = new Set(["P1001", "P1002", "P1008", "P1017", "P2002", "P2024", "P2025", "P2034"]);

export async function retryTwitchIdentityTransaction<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await run(); }
    catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (attempt === 2 || !code || !RETRYABLE_IDENTITY_ERRORS.has(code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 40 * (attempt + 1)));
    }
  }
}

export async function resolveTwitchIdentity(
  tx: Prisma.TransactionClient,
  identity: TwitchIdentityInput,
  diagnostic?: (stage: "owner-admin-not-found" | "owner-admin-not-linked" | "owner-account-not-admin" | "owner-admin-verified") => void
): Promise<TwitchIdentityResolution> {
  const select = { id: true, twitchUserId: true, twitchLogin: true, role: true,
    displayName: true, avatar: true, person: { select: { id: true } } } as const;
  const userByTwitchId = await tx.user.findUnique({ where: { twitchUserId: identity.twitchUserId }, select });
  const userByLogin = userByTwitchId?.twitchLogin === identity.twitchLogin
    ? userByTwitchId
    : await tx.user.findUnique({
      where: { twitchLogin: identity.twitchLogin },
      select,
    });

  // Observation only: all binding, conflict and role rules below are unchanged.
  if (userByTwitchId?.role === "ADMIN") diagnostic?.("owner-admin-verified");
  else if (userByLogin?.role === "ADMIN" && !userByTwitchId) diagnostic?.("owner-admin-not-linked");
  else if (!userByTwitchId && !userByLogin) diagnostic?.("owner-admin-not-found");
  else diagnostic?.("owner-account-not-admin");

  if (userByTwitchId && userByLogin && userByTwitchId.id !== userByLogin.id) {
    return { status: "identity-conflict" };
  }

  const existingUser = userByTwitchId ?? userByLogin;

  if (!existingUser) {
    const user = await tx.user.create({
      data: {
        twitchUserId: identity.twitchUserId,
        twitchLogin: identity.twitchLogin,
        displayName: identity.displayName,
        avatar: identity.avatar ?? null,
      },
      select: { id: true, twitchLogin: true, twitchUserId: true },
    });

    await ensurePersonProfile(tx, user.id, identity.displayName);
    return { status: "resolved", user };
  }

  if (
    existingUser.twitchUserId &&
    existingUser.twitchUserId !== identity.twitchUserId
  ) {
    return { status: "identity-conflict" };
  }

  if (!existingUser.twitchUserId && !(existingUser.role === "ADMIN"
    && process.env.UPMANDEX_ADMIN_TWITCH_ID === identity.twitchUserId)) {
    return { status: "identity-conflict" };
  }

  if (existingUser.twitchUserId === identity.twitchUserId && existingUser.twitchLogin === identity.twitchLogin &&
      existingUser.displayName === identity.displayName &&
      (identity.avatar === undefined || existingUser.avatar === identity.avatar) && existingUser.person) {
    const { id, twitchLogin, twitchUserId } = existingUser;
    return { status: "resolved", user: { id, twitchLogin, twitchUserId } };
  }

  const user = await tx.user.update({
    where: { id: existingUser.id, AND: { twitchUserId: existingUser.twitchUserId, role: existingUser.role } },
    data: {
      twitchUserId: identity.twitchUserId,
      twitchLogin: identity.twitchLogin,
      displayName: identity.displayName,
      ...(identity.avatar !== undefined ? { avatar: identity.avatar } : {}),
    },
    select: { id: true, twitchLogin: true, twitchUserId: true },
  });

  if (!existingUser.person) await ensurePersonProfile(tx, user.id, identity.displayName);
  return { status: "resolved", user };
}
