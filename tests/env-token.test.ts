// env-token.test.ts — window.env AUTH_JWT_TOKEN is sent to regenerateUrl; the regenerated token starts the session.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import {
  AppHttp,
  AppStorage,
  AUTH_USER,
  SESSION_INFO,
  TOKEN,
  endSession,
  exchangeEnvToken,
  isAuthenticatedSignal,
  resetEnvTokenExchange,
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
/** Runs fn with console.error muted; returns the messages. */
async function captureErrors(fn: () => Promise<void>): Promise<string[]> {
  const messages: string[] = [];
  const originalError = console.error;
  console.error = (message: unknown) => {
    messages.push(String(message));
  };
  try {
    await fn();
  } finally {
    console.error = originalError;
  }
  return messages;
}
describe("window.env AUTH_JWT_TOKEN", () => {
  afterEach(() => {
    endSession([], false);
    resetEnvTokenExchange();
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
  it("does nothing when a session is already saved (for example after a refresh)", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    AppStorage.setData(AUTH_USER, { id: "u1" });
    await exchangeEnvToken();
    expect(requestedUrls.length).toBe(0);
  });
  it("a failed regenerate is logged; nothing is saved and the app goes on signed out", async () => {
    useEnvToken("/org-util/jwt-regenerate");
    regenerateStatus = 401;
    const messages = await captureErrors(exchangeEnvToken);
    expect(messages.some((message) => message.includes("AUTH_JWT_TOKEN"))).toBe(true);
    expect(AppStorage.getText(TOKEN)).toBe("");
    expect(isAuthenticatedSignal.value).toBe(false);
  });
  it("without regenerateUrl the env token is not used (logged)", async () => {
    useEnvToken("");
    const messages = await captureErrors(exchangeEnvToken);
    expect(messages.some((message) => message.includes("regenerateUrl is empty"))).toBe(true);
    expect(requestedUrls.length).toBe(0);
    expect(AppStorage.getText(TOKEN)).toBe("");
  });
});
