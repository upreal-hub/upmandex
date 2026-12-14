import { AsyncLocalStorage } from "node:async_hooks";

type Stage = "oauth-checks" | "oauth-state" | "oauth-pkce" | "oauth-nonce" | "oidc-discovery" |
  "token-exchange" | "token-validation" | "profile-fetch" | "profile-validation" | "authjs-callback" |
  "private" | "helix-profile" | "prisma" | "session";
type Trace = { stage: Stage; upstreamStatus?: number };
const scope = new AsyncLocalStorage<Trace>();
const debugStages = new Map<string, Stage>([
  ["USE_STATE", "oauth-state"],
  ["USE_PKCECODEVERIFIER", "oauth-pkce"],
  ["USE_NONCE", "oauth-nonce"],
  ["authorization result", "authjs-callback"],
]);
const safeTypes = new Set(["CallbackRouteError","OAuthCallbackError","OAuthSignInError","InvalidCheck",
  "MissingSecret","InvalidProvider","UntrustedHost","AccessDenied","JWTSessionError","SessionTokenError",
  "TypeError","RangeError","Error","PrismaClientKnownRequestError","PrismaClientUnknownRequestError",
  "PrismaClientInitializationError","OperationProcessingError","ResponseBodyError",
  "AuthorizationResponseError","UnsupportedOperationError","WWWAuthenticateChallengeError",
  "AbortError","TimeoutError","JWTClaimValidationFailed","JWTExpired","OAuthResponseBodyError"]);
const safeCodes = new Set(["invalid_client","invalid_grant","invalid_request","unauthorized_client",
  "access_denied","server_error","temporarily_unavailable","unsupported_grant_type","invalid_scope",
  "ERR_INVALID_ARG_TYPE","OAUTH_INVALID_RESPONSE","OAUTH_INVALID_REQUEST","OAUTH_RESPONSE_BODY_ERROR",
  "OAUTH_JWT_CLAIM_COMPARISON_FAILED","OAUTH_INVALID_JWT","OAUTH_JWT_TIMESTAMP_CHECK_FAILED",
  "ECONNRESET","ETIMEDOUT","ENOTFOUND","EAI_AGAIN","P1000","P1001","P1002","P1017","P2002","P2024",
  "P2025","P2028","P2034","28P01","42P01","42703","40001","57P01"]);

export function withTwitchTrace<T>(request: Request, action: () => T): T {
  if (new URL(request.url).pathname !== "/api/auth/callback/twitch") return action();
  return scope.run({ stage: "oauth-checks" }, action);
}
export function traceStage(stage: Stage) {
  const ctx = scope.getStore();
  if (ctx) ctx.stage = stage;
}
export function traceAuthDebug(event: string) {
  // Intentionally do not accept Auth.js debug metadata (it may contain cookies or OAuth tokens).
  const stage = debugStages.get(event);
  if (stage) traceStage(stage);
}
export const traceTwitchFetch: typeof fetch = async (input, init) => {
  const ctx = scope.getStore();
  if (!ctx) return fetch(input, init);
  let stage: Stage | undefined;
  try {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    if (url.hostname === "id.twitch.tv") {
      if (url.pathname === "/oauth2/token") stage = "token-exchange";
      else if (url.pathname.endsWith("/userinfo")) stage = "profile-fetch";
      else if (url.pathname.endsWith("/.well-known/openid-configuration")) stage = "oidc-discovery";
      else if (url.pathname.endsWith("/keys") || url.pathname.endsWith("/jwks")) stage = "profile-validation";
    }
  } catch { /* The original fetch still handles the input. */ }
  if (stage) ctx.stage = stage;
  const response = await fetch(input, init);
  if (stage && !response.ok) ctx.upstreamStatus = response.status;
  else if (stage === "token-exchange") ctx.stage = "token-validation";
  else if (stage === "profile-fetch") ctx.stage = "profile-validation";
  else if (stage === "oidc-discovery") ctx.stage = "oauth-checks";
  return response;
};
export function logTwitchTrace(error: unknown) {
  const ctx = scope.getStore();
  if (!ctx) return;
  const nodes: Record<string, unknown>[] = [];
  const pending: unknown[] = [error];
  while (pending.length && nodes.length < 10) {
    const node = pending.shift();
    if (!node || typeof node !== "object" || nodes.includes(node as Record<string, unknown>)) continue;
    const record = node as Record<string, unknown>;
    nodes.push(record);
    pending.push(record.cause, record.err);
  }
  const types = nodes.flatMap(n => [n.type,n.name]).filter((v): v is string => typeof v === "string" && safeTypes.has(v));
  const code = nodes.flatMap(n => [n.error,n.code,n.errorCode,n.originalCode]).find(v => typeof v === "string" && safeCodes.has(v));
  const upstream = ctx.upstreamStatus;
  // No message, stack, request, response, URL, cookie, or token reaches the log sink.
  console.warn("UPMANDEX_TWITCH_TRACE", JSON.stringify({
    stage: ctx.stage, type: types[0] ?? "Unknown", causeType: types.find(t => t !== types[0]) ?? "Unknown",
    ...(code ? { code } : {}), ...(upstream && upstream >= 400 && upstream <= 599 ? { httpStatus: upstream } : {}),
  }));
}
