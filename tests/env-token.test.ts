// env-token.test.ts — window.env AUTH_JWT_TOKEN: decoded at once (authUserSignal = its user), then sent to regenerateUrl;
// the regenerated token starts the session again.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import {
  AppHttp,
  AppStorage,
  AUTH_USER,
  SESSION_INFO,
  TOKEN,
  authUserSignal,
  checkSession,
  endSession,
  exchangeEnvToken,
  isAuthenticatedSignal,
  resetEnvTokenExchange,
  resetSessionCheck,
  setAppConfig,
} from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";
type WindowWithEnv = Window & { env?: Record<string, string | undefined> };
const originalFetch = globalThis.fetch;
const sentAuthorizations: string[] = [];
const requestedUrls: string[] = [];
let regenerateStatus = 200;
/** An unsigned JWT with the given claims (expires in an hour). */
function buildJwt(claims: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const payload = Buffer.from(JSON.stringify({ ...claims, exp: exp })).toString("base64url");
  return `${header}.${payload}.sig`;
}
const ENV_TOKEN = buildJwt({ sub: "env-user" });
const NEW_TOKEN = buildJwt({ sub: "u-42", email: "asha@org.com", name: "Asha", roles: ["ADMIN"] });
async function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = String(input);
  requestedUrls.push(url);
  const headers = (init?.headers ?? {}) as Record<string, string>;
  sentAuthorizations.push(headers.Authorization ?? "");
  const isRegenerate = url.includes("/jwt-regenerate");
  const body = isRegenerate ? { data: { token: NEW_TOKEN } } : { data: [] };
  const status = isRegenerate ? regenerateStatus : 200;
  return new Response(JSON.stringify(body), { status: status, headers: { "content-type": "application/json" } });
}
function useEnvToken(regenerateUrl: string): void {
  setAppConfig({ appNameKey: "ENVTOK", companyDetails: emptyCompanyDetails, http: { baseUrl: "https://api.test/api", regenerateUrl: regenerateUrl } });
  (window as WindowWithEnv).env = { REACT_APP_ENVTOK_AUTH_JWT_TOKEN: ENV_TOKEN };
  globalThis.fetch = fakeFetch as typeof fetch;
}
/** Runs fn with console.error and console.warn muted; returns the messages. */
async function captureErrors(fn: () => Promise<void>): Promise<string[]> {
  const messages: string[] = [];
  const originalError = console.error;
  const originalWarn = console.warn;
  const capture = (message: unknown) => {
    messages.push(String(message));
  };
  console.error = capture;
  console.warn = capture;
  try {
    await fn();
  } finally {
    console.error = originalError;
    console.warn = originalWarn;
  }
  return messages;
}
describe("window.env AUTH_JWT_TOKEN", () => {
  afterEach(() => {
    endSession([], false);
    resetEnvTokenExchange();
    resetSessionCheck();
    (window as WindowWithEnv).env = undefined;
    globalThis.fetch = originalFetch;
    sentAuthorizations.length = 0;
    requestedUrls.length = 0;
    regenerateStatus = 200;
  });
  it("sends the env token to regenerateUrl and starts the session with the regenerated token", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    await exchangeEnvToken();
    expect(requestedUrls[0]).toContain("https://api.test/api/org-util/jwt-regenerate");
    expect(sentAuthorizations[0]).toBe(`Bearer ${ENV_TOKEN}`);
    // Neither the env token nor the new one is written to sessionStorage (the cookie carries it).
    expect(AppStorage.getText(TOKEN)).toBe("");
    const user = AppStorage.getData(AUTH_USER) as Record<string, unknown>;
    expect(user.id).toBe("u-42");
    expect(user.email).toBe("asha@org.com");
    const sessionInfo = AppStorage.getData(SESSION_INFO) as Record<string, unknown>;
    expect(sessionInfo.name).toBe("Asha");
    expect(isAuthenticatedSignal.value).toBe(true);
  });
  it("runs once per page; a request made meanwhile waits until the session is there", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    const first = exchangeEnvToken();
    const second = exchangeEnvToken();
    expect(first === second).toBe(true);
    await AppHttp.Get("/items");
    const regenerateIndex = requestedUrls.findIndex((url) => url.includes("/jwt-regenerate"));
    const itemIndex = requestedUrls.findIndex((url) => url.includes("/items"));
    expect(itemIndex > regenerateIndex).toBe(true);
    const regenerateCount = requestedUrls.filter((url) => url.includes("/jwt-regenerate")).length;
    expect(regenerateCount).toBe(1);
  });
  it("the session check on mount sends no second regenerate (the exchange counts as the check)", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    // SharedWebUiProvider: registerUiConfig (render) starts the exchange, startSessionCheck (useEffect) runs the check.
    const exchange = exchangeEnvToken();
    const isExpired = await checkSession();
    await exchange;
    expect(isExpired).toBe(false);
    const regenerateCount = requestedUrls.filter((url) => url.includes("/jwt-regenerate")).length;
    expect(regenerateCount).toBe(1);
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(authUserSignal.value?.id).toBe("u-42");
  });
  it("signs in with the user of the env token at once, before the exchange has answered", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    const exchange = exchangeEnvToken();
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(authUserSignal.value?.id).toBe("env-user");
    // The decoded user is saved too: AUTH_USER = the user, SESSION_INFO = all claims (sessionStorage).
    const savedUser = AppStorage.getData(AUTH_USER) as Record<string, unknown>;
    expect(savedUser.id).toBe("env-user");
    const sessionInfo = AppStorage.getData(SESSION_INFO) as Record<string, unknown>;
    expect(sessionInfo.sub).toBe("env-user");
    await exchange;
    expect(authUserSignal.value?.id).toBe("u-42");
  });
  it("the same user already signed in (a refresh): the user comes from the token, no new exchange", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    AppStorage.setData(AUTH_USER, { id: "env-user", name: "Saved name" });
    await exchangeEnvToken();
    expect(requestedUrls.length).toBe(0);
    expect(authUserSignal.value?.id).toBe("env-user");
    expect(authUserSignal.value?.name).toBeUndefined();
  });
  it("another user saved: the env token's user replaces it and the token is exchanged", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    AppStorage.setData(AUTH_USER, { id: "u1" });
    const exchange = exchangeEnvToken();
    expect(authUserSignal.value?.id).toBe("env-user");
    await exchange;
    const regenerateCount = requestedUrls.filter((url) => url.includes("/jwt-regenerate")).length;
    expect(regenerateCount).toBe(1);
  });
  it("after a log out, a later call (another library copy) does not sign in from the env token again", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    await exchangeEnvToken();
    endSession([], false);
    await exchangeEnvToken();
    expect(isAuthenticatedSignal.value).toBe(false);
    expect(authUserSignal.value).toBeNull();
  });
  it("a token that is not a JWT is logged and not used", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    (window as WindowWithEnv).env = { REACT_APP_ENVTOK_AUTH_JWT_TOKEN: "not-a-jwt" };
    const messages = await captureErrors(exchangeEnvToken);
    expect(messages.some((message) => message.includes("can not be decoded"))).toBe(true);
    expect(isAuthenticatedSignal.value).toBe(false);
    expect(requestedUrls.length).toBe(0);
  });
  it("a failed regenerate is logged and signs the user out; nothing is left saved", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    regenerateStatus = 401;
    const messages = await captureErrors(exchangeEnvToken);
    expect(messages.some((message) => message.includes("AUTH_JWT_TOKEN"))).toBe(true);
    expect(AppStorage.getText(TOKEN)).toBe("");
    expect(AppStorage.getText(AUTH_USER)).toBe("");
    expect(isAuthenticatedSignal.value).toBe(false);
    expect(authUserSignal.value).toBeNull();
  });
  it("without regenerateUrl the user is still read from the env token (a warning is logged, nothing is exchanged)", async () => {
    useEnvToken("");
    const messages = await captureErrors(exchangeEnvToken);
    expect(messages.some((message) => message.includes("regenerateUrl is empty"))).toBe(true);
    expect(requestedUrls.length).toBe(0);
    expect(AppStorage.getText(TOKEN)).toBe("");
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(authUserSignal.value?.id).toBe("env-user");
  });
});
