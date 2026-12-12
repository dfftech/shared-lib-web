// Tests for AppHttp headers, service URLs, session restore and progress.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { cleanup, render, screen } from "@testing-library/react";
import { Http } from "dff-util";
import {
  AUTH_USER,
  setAppConfig,
  AppHttp,
  AppStorage,
  BRANCH_ID,
  branchIdSignal,
  setBranch,
  LANG,
  SharedWebUiProvider,
  THEME,
  TOKEN,
  readEnvData,
  endSession,
  isAuthenticatedSignal,
  progressSignal,
  startSession,
  type UiConfig,
} from "../src/index.ts";
import { AppLayout } from "../src/layout.ts";
import { TEST_JWT_1, TEST_JWT_2, TEST_JWT_3, testConfig } from "./test-config.ts";
import { emptyCompanyDetails } from "./company-signal.ts";

const receivedRequests: Array<{ url: string; headers: Record<string, string>; credentials?: RequestCredentials }> = [];

/** Fake backend: remembers each request and answers with one option row. */
async function fakeBackendFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const headers = (init?.headers ?? {}) as Record<string, string>;
  receivedRequests.push({ url: String(input), headers: headers, credentials: init?.credentials });
  const body = JSON.stringify({ data: [{ key: "a", label: "A" }] });
  const responseOptions = { status: 200, headers: { "content-type": "application/json" } };
  return new Response(body, responseOptions);
}

const httpConfig: UiConfig = {
  ...testConfig,
  http: {
    baseUrl: "https://api.test/api",
    headers: { "x-app": "shared" },
    loadUrl: "https://api.test/api/app-sor/load",
  },
};

const COOKIE_EXPIRED = "Thu, 01 Jan 1970 00:00:00 GMT";
/** The token as the server sends it after sign in: a cookie (startSession no longer saves it in sessionStorage). */
function setTokenCookie(token: string): void {
  const encodedToken = encodeURIComponent(token);
  document.cookie = `TEST-TOKEN=${encodedToken}; path=/`;
}
function removeTokenCookie(): void {
  document.cookie = `TEST-TOKEN=; expires=${COOKIE_EXPIRED}; path=/`;
}
/** After each test: no component, no cookie, no session left for the next test. */
function cleanUpHttpTest(): void {
  cleanup();
  removeTokenCookie();
  endSession([], false);
}
async function renderWithHttp(): Promise<void> {
  render(
    <SharedWebUiProvider config={httpConfig}>
      <span>http-ready</span>
    </SharedWebUiProvider>,
  );
  await screen.findByText("http-ready");
}

async function testServiceUrlsAndHeaders(): Promise<void> {
  await renderWithHttp();
  expect(AppHttp.BaseUrl()).toBe("https://api.test/api");
  startSession({ id: "u1", name: "Asha" });
  setTokenCookie(`Bearer ${TEST_JWT_1}`);
  expect(isAuthenticatedSignal.value).toBe(true);
  setBranch("B7");
  globalThis.fetch = fakeBackendFetch as typeof fetch;
  await AppHttp.Load("ROLES", { active: true });
  const request = receivedRequests[0];
  expect(request?.url).toContain("https://api.test/api/app-sor/load/ROLES?active=true");
  expect(request?.headers.Authorization).toBe(`Bearer ${TEST_JWT_1}`);
  expect(request?.headers["x-branch-id"]).toBe("B7");
  expect(request?.headers["x-app"]).toBe("shared");
  expect(request?.headers["x-session-id"]?.length).toBeGreaterThan(10);
  // The tab id is saved with the app prefix: <APPNAMEKEY>-ACTIVE_SESSION_ID (sessionStorage).
  const savedSessionId = window.sessionStorage.getItem("TEST-ACTIVE_SESSION_ID");
  expect(request?.headers["x-session-id"]).toBe(savedSessionId);
  expect(window.sessionStorage.getItem("active_session_id")).toBeNull();
  await AppHttp.Post("https://api.test/api/items", { name: "x" });
  await AppHttp.Put("https://api.test/api/items", "9", { name: "y" });
  await AppHttp.Delete("https://api.test/api/items", "9");
  for (const sentRequest of receivedRequests) {
    expect(sentRequest.headers["x-session-id"]).toBe(savedSessionId);
  }
  expect(progressSignal.value).toBe(false);
  endSession();
  expect(isAuthenticatedSignal.value).toBe(false);
  const newSessionId = window.sessionStorage.getItem("TEST-ACTIVE_SESSION_ID");
  expect(newSessionId === savedSessionId).toBe(false);
}

interface WindowWithEnv {
  env?: Record<string, string>;
}

async function testEnvBaseUrlAndBranchHeader(): Promise<void> {
  await renderWithHttp();
  const windowWithEnv = window as unknown as WindowWithEnv;
  windowWithEnv.env = { REACT_APP_TEST_API_BASE_URL: "https://env.test/api" };
  expect(AppStorage.envData("api_base_url")).toBe("https://env.test/api");
  expect(AppHttp.BaseUrl()).toBe("https://env.test/api");
  expect(readEnvData("TEST", "API_BASE_URL")).toBe("https://env.test/api");
  expect(readEnvData("OTHER", "API_BASE_URL")).toBeNull();
  windowWithEnv.env = {};
  expect(AppHttp.BaseUrl()).toBe("https://api.test/api");
  const headersWithoutBranch = AppHttp.Headers();
  expect(headersWithoutBranch["x-branch-id"]).toBe("");
  expect(headersWithoutBranch["x-session-id"]?.length).toBeGreaterThan(10);
  setBranch("BR-1", "Main store");
  expect(window.sessionStorage.getItem("TEST-BRANCH_ID")).toBe("BR-1");
  expect(branchIdSignal.value).toBe("BR-1");
  const headers = AppHttp.Headers();
  expect(headers["x-branch-id"]).toBe("BR-1");
  AppStorage.setData(BRANCH_ID, "BR-2");
  const changedHeaders = AppHttp.Headers();
  expect(changedHeaders["x-branch-id"]).toBe("BR-2");
  endSession();
  expect(branchIdSignal.value).toBe("");
  expect(AppStorage.getData(BRANCH_ID)).toBeNull();
}

async function testTokenFromCookie(): Promise<void> {
  await renderWithHttp();
  setTokenCookie(`Bearer ${TEST_JWT_2}`);
  // Without AUTH_USER / SESSION_INFO the cookie token is not sent as Authorization.
  const headersWithoutUser = AppHttp.Headers();
  expect(headersWithoutUser.Authorization).toBeUndefined();
  AppStorage.setData(AUTH_USER, { id: "u2" });
  const headers = AppHttp.Headers();
  expect(headers.Authorization).toBe(`Bearer ${TEST_JWT_2}`);
  // A TOKEN in sessionStorage is never used (cookie only).
  removeTokenCookie();
  AppStorage.setData(TOKEN, `Bearer ${TEST_JWT_2}`);
  const headersWithoutCookie = AppHttp.Headers();
  expect(headersWithoutCookie.Authorization).toBeUndefined();
  AppStorage.removeData(TOKEN);
  AppStorage.removeData(AUTH_USER);
}

async function testStorageKeysAndLogout(): Promise<void> {
  await renderWithHttp();
  AppStorage.setData(THEME, "dark");
  AppStorage.setData(LANG, "ar-SA");
  expect(window.localStorage.getItem("TEST-THEME")).toBe("dark");
  expect(window.localStorage.getItem("TEST-LANG")).toBe("ar-SA");
  startSession(null);
  // The token is not kept by the library (the cookie carries it).
  expect(window.sessionStorage.getItem("TEST-TOKEN")).toBeNull();
  expect(isAuthenticatedSignal.value).toBe(true);
  endSession();
  expect(isAuthenticatedSignal.value).toBe(false);
  expect(AppStorage.getData(TOKEN)).toBeNull();
  expect(AppStorage.getText(THEME)).toBe("dark");
  expect(AppStorage.getText(LANG)).toBe("ar-SA");
}

const relativeHttpConfig: UiConfig = {
  ...testConfig,
  appNameKey: "RELATIVE",
  companyDetails: emptyCompanyDetails,
  http: { baseUrl: "/api/" },
};

async function testRelativeBaseUrlAndAppName(): Promise<void> {
  render(
    <SharedWebUiProvider config={relativeHttpConfig}>
      <AppLayout>
        <span>relative-ready</span>
      </AppLayout>
    </SharedWebUiProvider>,
  );
  await screen.findByText("relative-ready");
  expect(AppHttp.BaseUrl()).toBe("http://localhost/api");
  expect(Http.API_BASE_URL).toBe("http://localhost/api");
  expect(screen.getAllByText("RELATIVE").length).toBeGreaterThan(0);
  AppStorage.setData(TOKEN, TEST_JWT_3);
  expect(window.sessionStorage.getItem("RELATIVE-TOKEN")).toBe(TEST_JWT_3);
}

const logoutConfig: UiConfig = {
  ...testConfig,
  http: { baseUrl: "https://api.test/api", logoutUrl: "#logged-out" },
};

async function testLogoutRedirect(): Promise<void> {
  render(
    <SharedWebUiProvider config={logoutConfig}>
      <span>logout-ready</span>
    </SharedWebUiProvider>,
  );
  await screen.findByText("logout-ready");
  startSession(null);
  endSession([], false);
  expect(window.location.hash).toBe("");
  startSession(null);
  endSession();
  expect(window.location.hash).toBe("#logged-out");
  expect(AppStorage.getData(TOKEN)).toBeNull();
}

async function testFullUrlForAllMethods(): Promise<void> {
  await renderWithHttp();
  receivedRequests.length = 0;
  globalThis.fetch = fakeBackendFetch as typeof fetch;
  // A path is appended to http.baseUrl (one "/" between), an http(s) URL is used as it is.
  expect(AppHttp.FullUrl("/items")).toBe("https://api.test/api/items");
  expect(AppHttp.FullUrl("items")).toBe("https://api.test/api/items");
  expect(AppHttp.FullUrl("https://other.test/x")).toBe("https://other.test/x");
  expect(AppHttp.FullUrl("HTTP://other.test/y")).toBe("HTTP://other.test/y");
  await AppHttp.Get("/items", { page: 1 });
  await AppHttp.Post("items", { name: "x" });
  await AppHttp.Put("/items", "9", { name: "y" });
  await AppHttp.Delete("/items", "9");
  await AppHttp.Patch("/items/9", { name: "z" });
  await AppHttp.Get("http://other.test/plain");
  const urls: string[] = [];
  for (const sentRequest of receivedRequests) {
    urls.push(sentRequest.url);
  }
  expect(urls[0]).toBe("https://api.test/api/items?page=1");
  expect(urls[1]).toBe("https://api.test/api/items");
  expect(urls[2]).toBe("https://api.test/api/items/9");
  expect(urls[3]).toContain("https://api.test/api/items/9");
  expect(urls[4]).toBe("https://api.test/api/items/9");
  expect(urls[5]).toContain("http://other.test/plain");
  // Cookie auth: every request (Get, Post, Put, Delete, Patch) sends the cookies.
  for (const sentRequest of receivedRequests) {
    expect(sentRequest.credentials).toBe("include");
  }
}
async function testCredentialsFromConfig(): Promise<void> {
  const sameOriginConfig: UiConfig = { ...httpConfig, http: { ...httpConfig.http, credentials: "same-origin" } };
  render(
    <SharedWebUiProvider config={sameOriginConfig}>
      <span>credentials-ready</span>
    </SharedWebUiProvider>,
  );
  await screen.findByText("credentials-ready");
  receivedRequests.length = 0;
  globalThis.fetch = fakeBackendFetch as typeof fetch;
  await AppHttp.Get("/items");
  await AppHttp.Post("/items", { name: "x" });
  await AppHttp.Patch("/items/9", { name: "z" });
  for (const sentRequest of receivedRequests) {
    expect(sentRequest.credentials).toBe("same-origin");
  }
  expect(Http.CREDENTIALS).toBe("same-origin");
  setAppConfig(httpConfig);
  AppHttp.RawHeaders();
  expect(Http.CREDENTIALS).toBe("include");
}

/** Fake media server: remembers the request and answers with bytes. */
async function fakeMediaFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const headers = (init?.headers ?? {}) as Record<string, string>;
  receivedRequests.push({ url: String(input), headers: headers });
  const bytes = new Uint8Array([137, 80, 78, 71]);
  return new Response(bytes, { status: 200, headers: { "content-type": "image/png" } });
}

async function testMediaBlob(): Promise<void> {
  await renderWithHttp();
  receivedRequests.length = 0;
  startSession({ id: "u1", name: "Asha" });
  setTokenCookie(`Bearer ${TEST_JWT_3}`);
  globalThis.fetch = fakeMediaFetch as typeof fetch;
  const blob = await AppHttp.Media("/files/logo.png");
  const sameBlob = await AppHttp.Media("https://cdn.test/a.png", { size: "small" });
  expect(blob.size).toBe(4);
  expect(blob.type).toBe("image/png");
  expect(sameBlob.size).toBe(4);
  expect(receivedRequests[0]?.url).toBe("https://api.test/api/files/logo.png");
  expect(receivedRequests[0]?.headers.Authorization).toBe(`Bearer ${TEST_JWT_3}`);
  expect(receivedRequests[0]?.headers["Content-Type"]).toBe(undefined);
  expect(receivedRequests[1]?.url).toBe("https://cdn.test/a.png?size=small");
  endSession([], false);
}

describe("AppHttp", function describeHttp() {
  afterEach(cleanUpHttpTest);
  it("sends token, x-session-id, x-branch-id and extra headers", testServiceUrlsAndHeaders);
  it("uses window.env for the base URL and always sends x-branch-id and x-session-id", testEnvBaseUrlAndBranchHeader);
  it("reads the token from the cookie only (no signals)", testTokenFromCookie);
  it("goes to http.logoutUrl after endSession()", testLogoutRedirect);
  it("keeps LANG and THEME on log out and removes the token", testStorageKeysAndLogout);
  it("makes a relative base URL absolute and shows appNameKey when appName is missing", testRelativeBaseUrlAndAppName);
  it("adds http.baseUrl to paths in every method; http(s) URLs stay as they are", testFullUrlForAllMethods);
  it("uses config.http.credentials for every request (default include)", testCredentialsFromConfig);
  it("Media returns the body as a Blob with the usual headers", testMediaBlob);
});
