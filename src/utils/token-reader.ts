// token-reader.ts
// Reads the access token for the Authorization header (AppHttp calls readJwtToken before every request).
//
//   readJwtToken();            // "" when not signed in
//   readCookie("auth_token");  // a cookie value, "" when missing
//
// readJwtToken: nothing is read unless AUTH_USER or SESSION_INFO is saved (startSession, seedTokenFromEnv).
// Then the cookie (config.http.tokenCookie, or "<APPNAMEKEY>-TOKEN" / "TOKEN") wins over the sessionStorage TOKEN.
import type { UiConfig } from "../interfaces/ui-config.ts";
import { readAppConfig } from "./app-config.ts";
import { AppStorage, readPrefixedKey } from "./app-storage.ts";
import { AUTH_USER, SESSION_INFO, TOKEN } from "./storage-keys.ts";
/** Removes a "Bearer " prefix and spaces; "" for an empty, "null" or "undefined" value. */
function toPlainToken(value: string): string {
  const withoutBearer = value.replace(/^Bearer\s+/i, "");
  const token = withoutBearer.trim();
  const isMissing = token.length === 0 || token === "null" || token === "undefined";
  return isMissing ? "" : token;
}
/** Value of a browser cookie (decoded), "" when it is not set or document.cookie is not available. */
export function readCookie(name: string): string {
  const hasDocument = typeof document !== "undefined";
  if (!hasDocument || !name) {
    return "";
  }
  const cookieParts = document.cookie.split(";");
  for (const cookiePart of cookieParts) {
    const separatorIndex = cookiePart.indexOf("=");
    const rawName = cookiePart.slice(0, separatorIndex);
    const cookieName = rawName.trim();
    if (separatorIndex < 0 || cookieName !== name) {
      continue;
    }
    const rawValue = cookiePart.slice(separatorIndex + 1);
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return "";
}
/** Cookie names tried for the token: config.http.tokenCookie, else "<APPNAMEKEY>-<tokenKey>" and "<tokenKey>". */
function readTokenCookieNames(config: UiConfig | null, tokenKey: string): string[] {
  const tokenCookie = config?.http?.tokenCookie;
  if (tokenCookie) {
    return [tokenCookie];
  }
  const prefixedKey = readPrefixedKey(tokenKey);
  return [prefixedKey, tokenKey];
}
/** true when AppStorage has a signed-in user (AUTH_USER) or session info (SESSION_INFO); "null" counts as missing. */
function hasStoredSession(): boolean {
  const sessionKeys = [AUTH_USER, SESSION_INFO];
  for (const sessionKey of sessionKeys) {
    const storedText = AppStorage.getText(sessionKey);
    const isSet = storedText.length > 0 && storedText !== "null" && storedText !== "undefined";
    if (isSet) {
      return true;
    }
  }
  return false;
}
/**
 * JWT for the Authorization header. "" when missing.
 * No AUTH_USER and no SESSION_INFO saved (startSession, seedTokenFromEnv): "" (not signed in, nothing is read).
 * Otherwise:
 * 1. A cookie: config.http.tokenCookie, or "<APPNAMEKEY>-TOKEN" / "TOKEN". An HttpOnly cookie can not be read
 *    here; the browser still sends it with every request (credentials "include").
 * 2. Else AppStorage (config.http.tokenKey, default TOKEN, sessionStorage).
 */
export function readJwtToken(): string {
  const hasSession = hasStoredSession();
  if (!hasSession) {
    return "";
  }
  const config = readAppConfig();
  const tokenKey = config?.http?.tokenKey ?? TOKEN;
  const cookieNames = readTokenCookieNames(config, tokenKey);
  for (const cookieName of cookieNames) {
    const cookieValue = readCookie(cookieName);
    const cookieToken = toPlainToken(cookieValue);
    if (cookieToken) {
      return cookieToken;
    }
  }
  const storedToken = AppStorage.getText(tokenKey);
  return toPlainToken(storedToken);
}
