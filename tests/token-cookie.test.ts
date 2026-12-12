// token-cookie.test.ts — readJwtToken: only with AUTH_USER or SESSION_INFO saved; then the cookie, then the stored TOKEN.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { AppHttp, AppStorage, AUTH_USER, readCookie, readJwtToken, SESSION_INFO, setAppConfig, TOKEN } from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";
const COOKIE_EXPIRED = "Thu, 01 Jan 1970 00:00:00 GMT";
function setCookie(name: string, value: string): void {
  const encodedValue = encodeURIComponent(value);
  document.cookie = `${name}=${encodedValue}; path=/`;
}
function removeCookie(name: string): void {
  document.cookie = `${name}=; expires=${COOKIE_EXPIRED}; path=/`;
}
function clearTokenState(): void {
  AppStorage.removeData(TOKEN);
  AppStorage.removeData(AUTH_USER);
  AppStorage.removeData(SESSION_INFO);
  removeCookie("COOKIETEST-TOKEN");
  removeCookie("TOKEN");
  removeCookie("auth_token");
}
describe("Token from a cookie", () => {
  afterEach(clearTokenState);
  it("reads a cookie value (decoded)", () => {
    setCookie("auth_token", "a b");
    expect(readCookie("auth_token")).toBe("a b");
    expect(readCookie("missing")).toBe("");
  });
  it("uses the <APPNAMEKEY>-TOKEN cookie, then the TOKEN cookie", () => {
    setAppConfig({ appNameKey: "COOKIETEST", companyDetails: emptyCompanyDetails });
    AppStorage.setData(AUTH_USER, { id: "u1" });
    setCookie("TOKEN", "plain-cookie-token");
    expect(readJwtToken()).toBe("plain-cookie-token");
    setCookie("COOKIETEST-TOKEN", "Bearer prefixed-cookie-token");
    expect(readJwtToken()).toBe("prefixed-cookie-token");
  });
  it("prefers the cookie over the stored token", () => {
    setAppConfig({ appNameKey: "COOKIETEST", companyDetails: emptyCompanyDetails });
    AppStorage.setData(TOKEN, "session-token");
    AppStorage.setData(AUTH_USER, { id: "u1" });
    setCookie("COOKIETEST-TOKEN", "cookie-token");
    expect(readJwtToken()).toBe("cookie-token");
  });
  it("reads the cookie only with AUTH_USER or SESSION_INFO; never a sessionStorage TOKEN", () => {
    setAppConfig({ appNameKey: "COOKIETEST", companyDetails: emptyCompanyDetails });
    AppStorage.setData(TOKEN, "session-token");
    setCookie("COOKIETEST-TOKEN", "cookie-token");
    expect(readJwtToken()).toBe("");
    AppStorage.setData(AUTH_USER, null);
    expect(readJwtToken()).toBe("");
    AppStorage.setData(SESSION_INFO, { sub: "u1" });
    expect(readJwtToken()).toBe("cookie-token");
    removeCookie("COOKIETEST-TOKEN");
    // Cookie only: the TOKEN in sessionStorage is not used.
    expect(readJwtToken()).toBe("");
  });
  it("uses config.http.tokenCookie and sends it as Authorization", () => {
    setAppConfig({ appNameKey: "COOKIETEST", companyDetails: emptyCompanyDetails, http: { tokenCookie: "auth_token" } });
    AppStorage.setData(SESSION_INFO, { sub: "u1" });
    setCookie("TOKEN", "ignored");
    setCookie("auth_token", "named-cookie-token");
    expect(readJwtToken()).toBe("named-cookie-token");
    const headers = AppHttp.RawHeaders();
    expect(headers.Authorization).toBe("Bearer named-cookie-token");
  });
});
