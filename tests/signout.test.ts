// signout.test.ts — endSession POSTs config.http.signoutUrl (with the token and cookies) before it clears the session.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { AppStorage, AUTH_USER, endSession, setAppConfig } from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";

type SentRequest = { url: string; init: RequestInit };

const originalFetch = globalThis.fetch;
const sentRequests: SentRequest[] = [];
let isFetchFailing = false;

async function recordFetch(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  sentRequests.push({ url, init });
  if (isFetchFailing) {
    throw new Error("network down");
  }
  return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
}

/** The token cookie the server set at sign in. */
function setTokenCookie(token: string): void {
  document.cookie = `SIGNOUTTEST-TOKEN=${token}; path=/`;
}
function removeTokenCookie(): void {
  document.cookie = "SIGNOUTTEST-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
}
function signIn(signoutUrl: string | undefined): void {
  setAppConfig({ appNameKey: "SIGNOUTTEST", companyDetails: emptyCompanyDetails, http: { baseUrl: "https://api.test/api", signoutUrl } });
  globalThis.fetch = recordFetch as typeof fetch;
  AppStorage.setData(AUTH_USER, { id: "u1" });
  setTokenCookie("old.jwt.token");
}

function readAuthorization(request: SentRequest): string {
  const headers = request.init.headers as Record<string, string>;
  return headers.Authorization ?? "";
}

function testSignoutSent(): void {
  signIn("/org-sor/auth-signout");
  endSession([], false);
  expect(sentRequests.length).toBe(1);
  const request = sentRequests[0];
  expect(request.url).toBe("https://api.test/api/org-sor/auth-signout");
  expect(request.init.method).toBe("POST");
  expect(request.init.credentials).toBe("include");
  expect(request.init.keepalive).toBe(true);
  // Sent before the session is cleared (the token cookie is still read then).
  expect(readAuthorization(request)).toBe("Bearer old.jwt.token");
  expect(AppStorage.getData(AUTH_USER)).toBe(null);
}

function testNoSignoutUrl(): void {
  signIn(undefined);
  endSession([], false);
  expect(sentRequests.length).toBe(0);
}

async function testFailureStillLogsOut(): Promise<void> {
  isFetchFailing = true;
  signIn("/org-sor/auth-signout");
  endSession([], false);
  await Promise.resolve();
  expect(sentRequests.length).toBe(1);
  expect(AppStorage.getData(AUTH_USER)).toBe(null);
}

describe("sign-out request", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    sentRequests.length = 0;
    isFetchFailing = false;
    removeTokenCookie();
  });

  it("POSTs signoutUrl with token and cookies before clearing the session", testSignoutSent);
  it("sends nothing without signoutUrl", testNoSignoutUrl);
  it("a failed request still logs out", testFailureStillLogsOut);
});
