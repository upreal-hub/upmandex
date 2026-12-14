import assert from "node:assert/strict";
import test from "node:test";
import { logTwitchTrace, traceAuthDebug, traceStage, traceTwitchFetch, withTwitchTrace } from "./twitch-callback-trace";

const req = new Request("https://upmandex.test/api/auth/callback/twitch?code=private-oauth-code");

test("scopes traces to the Twitch callback and never emits sensitive diagnostic values", async t => {
  const output: string[] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => output.push(args.join(" ")));
  logTwitchTrace({ type: "CallbackRouteError" });
  withTwitchTrace(new Request("https://upmandex.test/api/auth/session"), () => logTwitchTrace({ type: "CallbackRouteError" }));
  assert.equal(output.length, 0);
  await withTwitchTrace(req, async () => {
    await Promise.resolve();
    traceAuthDebug("USE_PKCECODEVERIFIER");
    logTwitchTrace({ type: "CallbackRouteError", message: "private-token", stack: "private-stack",
      cause: { err: { name: "TypeError", code: "ERR_INVALID_ARG_TYPE", message: "private-cookie" } } });
  });
  assert.equal(output.length, 1);
  assert.match(output[0], /"stage":"oauth-pkce","type":"CallbackRouteError","causeType":"TypeError","code":"ERR_INVALID_ARG_TYPE"/);
  assert.doesNotMatch(output.join("\n"), /private-|upmandex\.test|https:/);
});

test("distinguishes Twitch token HTTP failure without reading the body or changing the fetch", async t => {
  const output: string[] = [];
  const response = new Response("private-provider-response", { status: 401 });
  const input = "https://id.twitch.tv/oauth2/token";
  const init = { method: "POST", body: "private-client-secret" };
  t.mock.method(console, "warn", (...args: unknown[]) => output.push(args.join(" ")));
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, input);
    assert.equal(options, init);
    return response;
  });
  await withTwitchTrace(req, async () => {
    assert.equal(await traceTwitchFetch(input, init), response);
    assert.equal(response.bodyUsed, false);
    logTwitchTrace({ type: "CallbackRouteError", cause: { err: { name: "ResponseBodyError",
      error: "invalid_client", error_description: "private-response-field" } } });
  });
  assert.match(output[0], /"stage":"token-exchange".*"causeType":"ResponseBodyError","code":"invalid_client","httpStatus":401/);
  assert.doesNotMatch(output.join("\n"), /private-/);
});

test("keeps concurrent callbacks separate and permits only fixed codes and types", async t => {
  const output: string[] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => output.push(args.join(" ")));
  await Promise.all([
    withTwitchTrace(req, async () => {
      traceStage("prisma");
      await Promise.resolve();
      logTwitchTrace({ type: "CallbackRouteError", cause: { err: { code: "P2025" } } });
    }),
    withTwitchTrace(req, async () => {
      traceStage("private");
      logTwitchTrace({ type: "private-secret", code: "private-custom-code" });
    }),
  ]);
  assert.ok(output.some(line => line.includes('"stage":"prisma"') && line.includes('"code":"P2025"')));
  assert.ok(output.some(line => line.includes('"stage":"private"') && line.includes('"type":"Unknown"')));
  assert.doesNotMatch(output.join("\n"), /private-secret|private-custom-code/);
});
