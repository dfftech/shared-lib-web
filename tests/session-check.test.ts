// session-check.test.ts — a stored user without a valid token cookie is logged out (toast + cleared session).
// The cookie is HttpOnly, so the server decides: GET regenerateUrl answers 401 when it is missing or no longer valid.
import { afterEach, beforeEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import {
  AUTH_USER,
  AppStorage,
  REMEMBERED_EMAIL,
  authUserSignal,
  checkSession,
  endSession,
  isAuthenticatedSignal,
  resetSessionCheck,
  setAppConfig,
  startSession,
  toastsSignal,
  clearToasts,
  type UiConfig,
} from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";

const REGENERATE_URL = "https://api.test/regenerate";
const realFetch = globalThis.fetch;
let requestCount = 0;

/** Answers every request with this status (a number) or fails the request (null). */
function fakeServer(status: number | null): void {
  globalThis.fetch = async function fakeFetch() {
    requestCount += 1;
    if (status === null) {
      throw new TypeError("network down");
    }
    return new Response("{}", { status: status });
  } as typeof fetch;
}

function configWith(regenerateUrl: string | undefined): UiConfig {
  return { appNameKey: "SESSCHK", companyDetails: emptyCompanyDetails, http: { baseUrl: "https://api.test", regenerateUrl: regenerateUrl } };
}

/** The text of the first toast, or "". */
function firstToast(): string {
  const first = toastsSignal.value[0];
  return first ? first.message : "";
}

describe("checkSession", () => {
  beforeEach(() => {
    requestCount = 0;
    resetSessionCheck();
    clearToasts();
    setAppConfig(configWith(REGENERATE_URL));
    startSession({ id: "P1", email: "a@b.com" });
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    endSession([], false);
    clearToasts();
  });

  it("401 with a stored user: clears the session and shows the expired toast", async () => {
    fakeServer(401);
    const isExpired = await checkSession();
    expect(isExpired).toBe(true);
    expect(isAuthenticatedSignal.value).toBe(false);
    expect(authUserSignal.value).toBe(null);
    expect(AppStorage.getText(AUTH_USER)).toBe("");
    expect(firstToast()).toBe("Your session has expired. Please sign in again.");
  });

  it("200 (cookie valid): the session stays", async () => {
    fakeServer(200);
    expect(await checkSession()).toBe(false);
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(toastsSignal.value.length).toBe(0);
  });

  it("a network error or a 500 does not log out", async () => {
    fakeServer(null);
    expect(await checkSession()).toBe(false);
    resetSessionCheck();
    fakeServer(500);
    expect(await checkSession()).toBe(false);
    expect(isAuthenticatedSignal.value).toBe(true);
  });

  it("no stored user: no request", async () => {
    endSession([], false);
    fakeServer(401);
    expect(await checkSession()).toBe(false);
    expect(requestCount).toBe(0);
  });

  it("no regenerateUrl in the config: no request", async () => {
    setAppConfig(configWith(undefined));
    fakeServer(401);
    expect(await checkSession()).toBe(false);
    expect(requestCount).toBe(0);
    expect(isAuthenticatedSignal.value).toBe(true);
  });

  it("at most one request per interval", async () => {
    fakeServer(200);
    await checkSession();
    await checkSession();
    await checkSession();
    expect(requestCount).toBe(1);
  });
});

describe("REMEMBERED_EMAIL storage", () => {
  afterEach(() => {
    endSession([], false);
    AppStorage.removeData(REMEMBERED_EMAIL);
  });

  it("is saved in localStorage only and survives a log out", () => {
    setAppConfig(configWith(undefined));
    AppStorage.setData(REMEMBERED_EMAIL, "a@b.com");
    expect(localStorage.getItem("SESSCHK-REMEMBERED_EMAIL")).toBe("a@b.com");
    expect(sessionStorage.getItem("SESSCHK-REMEMBERED_EMAIL")).toBeNull();
    endSession([], false);
    expect(AppStorage.getData(REMEMBERED_EMAIL)).toBe("a@b.com");
    expect(localStorage.getItem("SESSCHK-REMEMBERED_EMAIL")).toBe("a@b.com");
  });

  it("removeData removes it from localStorage (remember me unticked)", () => {
    setAppConfig(configWith(undefined));
    AppStorage.setData(REMEMBERED_EMAIL, "a@b.com");
    AppStorage.removeData(REMEMBERED_EMAIL);
    expect(localStorage.getItem("SESSCHK-REMEMBERED_EMAIL")).toBeNull();
  });
});
