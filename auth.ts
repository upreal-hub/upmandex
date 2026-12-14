import NextAuth, { customFetch, type DefaultSession, type NextAuthConfig } from "next-auth";
import Twitch from "next-auth/providers/twitch";
import { prisma } from "@/lib/prisma";
import { ensurePersonForTwitchSession, readTwitchSessionPerson, resolveTwitchIdentity, retryTwitchIdentityTransaction } from "@/lib/twitch-identity";
import { normalizeTwitchLogin } from "@/lib/validation";
import { isPrivateSiteMember } from "@/lib/private-site-access";
import { isSitePrivate, readPublication } from "@/lib/site-publication";
import { isMewPreparationTarget, mewSessionAuthOrigin } from "@/lib/mew-session-operation.mjs";
import { mewTarget } from "@/lib/mew-runtime-target.mjs";
import { logAuthDiagnostic, logAuthJsError, privateConfigInvalid, safeAuthCode } from "@/lib/auth-diagnostics.mjs";
import { logTwitchTrace, traceAuthDebug, traceStage, traceTwitchFetch } from "@/lib/twitch-callback-trace";

// Only the temporary isolated operation deployment uses its own OAuth origin.
const operationOrigin = (() => {
  try { return mewSessionAuthOrigin(process.env); }
  catch (error) { logAuthDiagnostic("private-config-invalid"); throw error; }
})();
if (operationOrigin) {
  process.env.AUTH_URL = operationOrigin;
  process.env.NEXTAUTH_URL = operationOrigin;
}

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & { twitchUserId?: string; isAdmin?: boolean; personId?: string };
    profileLinkIssue?: "conflict" | "unavailable";
  }
}

function denied(stage: string, twitchUserId: string | null, code?: string) {
  logAuthDiagnostic(stage, twitchUserId, { code });
  return false;
}

export const authConfig = {
  debug: false,
  logger: {
    error(error) { logAuthJsError(error); logTwitchTrace(error); },
    debug: traceAuthDebug,
    warn: () => logAuthDiagnostic("authjs-warning"),
  },
  session: { strategy: "jwt" },
  providers: [Twitch({
    clientId: process.env.AUTH_TWITCH_ID!,
    clientSecret: process.env.AUTH_TWITCH_SECRET!,
    [customFetch]: traceTwitchFetch,
  })],
  callbacks: {
    async signIn({ user, account }) {
      const twitchUserId = account?.provider === "twitch" ? account.providerAccountId : null;
      let stage = "account";
      try {
      const clientId = process.env.AUTH_TWITCH_ID;
      if (!clientId) return denied("auth-config-incomplete", twitchUserId);
      if (!twitchUserId || !/^[1-9]\d{0,29}$/.test(twitchUserId) || !account?.access_token) return denied("account-incomplete", twitchUserId);
      const mewRuntime = process.env.UPMANDEX_MEW_RUNTIME_ENABLED === "1";
      if (mewRuntime && !isMewPreparationTarget(process.env, mewTarget)) {
        return denied("private-config-invalid", twitchUserId);
      }
      if (mewRuntime) {
        const publication = await readPublication();
        if (!publication.available || publication.status !== "PRIVATE") return denied("private-config-invalid", twitchUserId);
      }
      stage = "private-membership";
      traceStage("private");
      let publicationUnavailable = false;
      if (mewRuntime || await isSitePrivate(() => { publicationUnavailable = true; })) {
        if (publicationUnavailable) {
          denied("publication-unavailable", twitchUserId);
          return "/profile?link=unavailable";
        }
        // Diagnose configuration separately without granting or revoking any additional access.
        const invalid = privateConfigInvalid(process.env);
        if (invalid) logAuthDiagnostic("private-config-invalid", twitchUserId);
        if (!isPrivateSiteMember(twitchUserId)) return denied("private-not-allowed", twitchUserId);
      }
      // Twitch's OIDC display name is not an authoritative login for historical claims.
      stage = "helix-request";
      traceStage("helix-profile");
      const response = await fetch("https://api.twitch.tv/helix/users", {
        headers: { Authorization: `Bearer ${account.access_token}`, "Client-Id": clientId },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (!response?.ok) return denied(response ? "helix-http-refused" : "helix-unreachable", twitchUserId, response ? String(response.status) : undefined);
      stage = "helix-profile";
      const payload = await response.json().catch(() => null) as {
        data?: Array<{ id?: unknown; login?: unknown; display_name?: unknown; profile_image_url?: unknown }>;
      } | null;
      const profile = payload?.data?.[0];
      if (profile?.id !== twitchUserId || typeof profile.login !== "string") return denied("helix-identity-mismatch", twitchUserId);
      const twitchLogin = normalizeTwitchLogin(profile.login);
      if (!twitchLogin) return denied("invalid-twitch-login", twitchUserId);
      if (mewRuntime) {
        stage = "database-identity-resolution";
        traceStage("prisma");
        const linked = await prisma.user.findUnique({ where: { twitchUserId }, select: { twitchLogin: true, person: { select: { id: true } } } });
        return (linked?.twitchLogin === twitchLogin && Boolean(linked.person)) || denied("database-identity-conflict", twitchUserId);
      }
      const displayName = typeof profile.display_name === "string" && profile.display_name.trim()
        ? profile.display_name.trim() : twitchLogin;
      stage = "database-identity-resolution";
      traceStage("prisma");
      const result = await retryTwitchIdentityTransaction(() => prisma.$transaction((tx) => resolveTwitchIdentity(tx, {
        twitchUserId, twitchLogin, displayName,
        avatar: typeof profile.profile_image_url === "string" ? profile.profile_image_url : user.image ?? null,
      }, (state) => {
        if (twitchUserId === process.env.UPMANDEX_RELEASE_ADMIN_TWITCH_ID) logAuthDiagnostic(state, twitchUserId);
      })));
      if (result.status === "resolved") return true;
      denied("database-identity-conflict", twitchUserId);
      return "/profile?link=conflict";
      } catch (error) {
        const failure = error as { code?: unknown; errorCode?: unknown };
        denied(stage, twitchUserId, safeAuthCode(failure?.code) ?? safeAuthCode(failure?.errorCode));
        if (stage === "database-identity-resolution") return "/profile?link=unavailable";
        throw error;
      }
    },
    async jwt({ token, account }) {
      traceStage("session");
      if (account?.provider === "twitch") {
        token.twitchUserId = account.providerAccountId;
      }
      if (typeof token.twitchUserId !== "string") return null;
      let publicationUnavailable = false;
      const privateSite = await isSitePrivate(() => { publicationUnavailable = true; });
      if (publicationUnavailable) {
        token.isAdmin = false;
        token.profileLinkIssue = "unavailable";
        denied("publication-unavailable", token.twitchUserId);
        if (account) throw new Error("Publication state could not be verified");
        return token;
      }
      if (privateSite && !isPrivateSiteMember(token.twitchUserId)) {
        traceStage("private");
        denied("jwt-private-not-allowed", token.twitchUserId);
        return null;
      }
      if (account) delete token.personId;
      delete token.profileLinkIssue;
      token.isAdmin = false;
      const twitchId = token.twitchUserId;
      try {
        let linked = await retryTwitchIdentityTransaction(() => readTwitchSessionPerson(prisma, twitchId));
        if (linked && !linked.person && !token.personId && process.env.UPMANDEX_MEW_RUNTIME_ENABLED !== "1") {
          linked = await retryTwitchIdentityTransaction(() => prisma.$transaction(tx => ensurePersonForTwitchSession(tx, twitchId)));
        }
        if (linked?.person && (!token.personId || token.personId === linked.person.id)) {
          token.personId = linked.person.id;
          token.isAdmin = linked.role === "ADMIN";
        } else {
          token.profileLinkIssue = "conflict";
          denied("database-identity-conflict", twitchId);
        }
      } catch (error) {
        token.profileLinkIssue = "unavailable";
        denied("database-identity-resolution", twitchId, safeAuthCode((error as { code?: unknown } | null)?.code));
      }
      if (account && (!token.personId || token.profileLinkIssue)) throw new Error("Twitch sign-in could not verify the Person link");
      return token;
    },
    session({ session, token }) {
      traceStage("session");
      // Keep the signed cookie for recovery, but expose no authenticated user during a link failure.
      if (token.profileLinkIssue || typeof token.personId !== "string" || typeof token.twitchUserId !== "string") {
        const issue = token.profileLinkIssue === "conflict" ? "conflict" : "unavailable";
        // Explicit undefined also suppresses the NextAuth server wrapper's token-as-user fallback.
        return Object.assign(session, { user: undefined, profileLinkIssue: issue });
      }
      session.user.twitchUserId = token.twitchUserId;
      session.user.personId = token.personId;
      session.user.isAdmin = token.isAdmin === true;
      return session;
    },
  },
} satisfies NextAuthConfig;

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);
