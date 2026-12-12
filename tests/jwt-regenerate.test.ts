// jwt-regenerate.test.ts — AppHttp regenerates an invalid token once (readSharedGetCache), or logs out on an error.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { AppHttp, AppStorage, AUTH_USER, endSession, ensureFreshToken, readJwtToken, setAppConfig } from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";

const originalFetch = globalThis.fetch;
const requestedUrls: string[] = [];
let regenerateBody: unknown = {};
let regenerateStatus = 200;

/** An unsigned JWT that expires in the given seconds (negative = already expired). */
function buildJwt(expiresInSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const payload = Buffer.from(JSON.stringify({ exp: exp })).toString("base64url");
  return `${header}.${payload}.sig`;
}

const NEW_TOKEN = buildJwt(3600);

/** The token cookie (the server sets it at sign in and again on every regenerate). */
function setTokenCookie(token: string): void {
  document.cookie = `JWTTEST-TOKEN=${token}; path=/`;
}
function removeTokenCookie(): void {
  document.cookie = "JWTTEST-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
}
/** What the server does with a regenerate reply: Set-Cookie with the new token. */
function setCookieFromReply(body: unknown): void {
  const reply = body as { token?: string; data?: { token?: string } } | null;
  const token = reply?.token ?? reply?.data?.token;
  if (token) {
    setTokenCookie(token);
  }
}
async function regenerateFetch(input: string | URL | Request): Promise<Response> {
  const url = String(input);
  requestedUrls.push(url);
  const isRegenerate = url.includes("/jwt-regenerate");
  const body = isRegenerate ? regenerateBody : { data: [] };
  const status = isRegenerate ? regenerateStatus : 200;
  if (isRegenerate && status === 200) {
    setCookieFromReply(body);
  }
  return new Response(JSON.stringify(body), { status: status, headers: { "content-type": "application/json" } });
}

function useRegenerateConfig(): void {
  setAppConfig({ appNameKey: "JWTTEST", companyDetails: emptyCompanyDetails, http: { baseUrl: "https://api.test/api", regenerateUrl: "/org-util/jwt-regenerate" } });
  globalThis.fetch = regenerateFetch as typeof fetch;
  // readJwtToken reads the cookie only when AUTH_USER (or SESSION_INFO) is saved too.
  AppStorage.setData(AUTH_USER, { id: "u1" });
}

function countRegenerates(): number {
  return requestedUrls.filter((url) => url.includes("/jwt-regenerate")).length;
}

describe("JWT regenerate", () => {
  afterEach(() => {
    endSession([], false);
    requestedUrls.length = 0;
    regenerateStatus = 200;
    globalThis.fetch = originalFetch;
    removeTokenCookie();
  });

  it("a valid token is not regenerated", async () => {
    useRegenerateConfig();
    setTokenCookie(NEW_TOKEN);
    await AppHttp.Get("/a");
    expect(countRegenerates()).toBe(0);
  });

  it("an expired token: one regenerate for parallel requests; the new cookie token is read", async () => {
    useRegenerateConfig();
    regenerateBody = { data: { token: NEW_TOKEN } };
    setTokenCookie(buildJwt(-10));
    await Promise.all([AppHttp.Get("/a"), AppHttp.Post("/b", {}), AppHttp.Get("/c")]);
    expect(countRegenerates()).toBe(1);
    expect(readJwtToken()).toBe(NEW_TOKEN);
  });

  it("a reply with { token } works too", async () => {
    useRegenerateConfig();
    regenerateBody = { token: NEW_TOKEN };
    setTokenCookie(buildJwt(-10));
    await ensureFreshToken();
    expect(readJwtToken()).toBe(NEW_TOKEN);
  });

  it("an invalid token with an empty regenerateUrl throws at the call", async () => {
    setAppConfig({ appNameKey: "JWTTEST", companyDetails: emptyCompanyDetails, http: { baseUrl: "https://api.test/api" } });
    globalThis.fetch = regenerateFetch as typeof fetch;
    AppStorage.setData(AUTH_USER, { id: "u1" });
    setTokenCookie(NEW_TOKEN);
    await AppHttp.Get("/a");
    setTokenCookie(buildJwt(-10));
    let hasThrown = false;
    try {
      await AppHttp.Get("/a");
    } catch {
      hasThrown = true;
    }
    expect(hasThrown).toBe(true);
  });

  it("an error logs out (no token read any more)", async () => {
    useRegenerateConfig();
    regenerateStatus = 401;
    regenerateBody = { message: "expired" };
    setTokenCookie(buildJwt(-10));
    await ensureFreshToken();
    expect(readJwtToken()).toBe("");
  });
});
