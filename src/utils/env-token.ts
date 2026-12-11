// env-token.ts
// A token given in window.env (REACT_APP_<APPNAMEKEY>_AUTH_JWT_TOKEN, set by env.js) is NOT saved as it is.
// At load time it is sent once to config.http.regenerateUrl (Authorization: Bearer <env token>); the token of the
// reply is decoded and the session started with it (startSession, which does not save the token itself: the server
// keeps it in the cookie, sent with every request):
//   AUTH_USER     id (id / userId / sub), email, name, mobile, pic, persona, roles of the decoded token
//   SESSION_INFO  the whole decoded token
//
//   window.env = { REACT_APP_ORG_AUTH_JWT_TOKEN: "<jwt>" };   // appNameKey "ORG"
//   http: { regenerateUrl: `${MsUrl.utils}/jwt-regenerate` }
//
// Runs only when there is no session yet (no AUTH_USER / SESSION_INFO saved, so not again after a refresh), once per
// page for the shell and every MFE copy.
// Requests made meanwhile wait for it (ensureFreshToken). Any error is logged; the app goes on signed out.
import { JwtDecode } from "dff-util";
import type { AuthUser } from "../interfaces/app-types.ts";
import { startSession } from "../state/auth-service.ts";
import { readRegenerateUrl, requestRegeneratedToken } from "./app-http.ts";
import { AppStorage } from "./app-storage.ts";
import { SESSION_INFO } from "./storage-keys.ts";
import { hasStoredSession, readEnvTokenExchange, writeEnvTokenExchange } from "./token-reader.ts";
/** window.env name part of the token: REACT_APP_<APPNAMEKEY>_AUTH_JWT_TOKEN. */
export const AUTH_JWT_TOKEN_ENV = "AUTH_JWT_TOKEN";
const LOG_PREFIX = "shared-lib-web:";
/** Text of a claim, or undefined. */
function readClaimText(value: unknown): string | undefined {
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}
/** The signed-in user from the decoded token (claims that are missing stay undefined). */
export function buildUserFromPayload(payload: Record<string, unknown>): AuthUser {
  const idClaim = payload.id ?? payload.userId ?? payload.sub;
  const roles = Array.isArray(payload.roles) ? payload.roles.map(String) : undefined;
  return {
    id: readClaimText(idClaim),
    email: readClaimText(payload.email),
    name: readClaimText(payload.name),
    mobile: readClaimText(payload.mobile),
    pic: readClaimText(payload.pic),
    persona: readClaimText(payload.persona),
    roles: roles,
  };
}
/** Sends the env token to regenerateUrl and starts the session with the new token. Never throws. */
async function runEnvTokenExchange(envToken: string): Promise<void> {
  try {
    const newToken = await requestRegeneratedToken(envToken);
    const payload = JwtDecode(newToken) as Record<string, unknown>;
    // SESSION_INFO first: startSession tells the other library copies, which then read a complete session.
    AppStorage.setData(SESSION_INFO, payload);
    const user = buildUserFromPayload(payload);
    startSession(newToken, user);
  } catch (error) {
    console.error(`${LOG_PREFIX} could not regenerate the window.env ${AUTH_JWT_TOKEN_ENV} (config.http.regenerateUrl); the app goes on signed out.`, error);
  }
}
/**
 * Load time (called by SharedWebUiProvider): exchanges window.env AUTH_JWT_TOKEN for a regenerated token, see the top
 * of this file. Returns the running (or finished) exchange; a resolved promise when there is nothing to do.
 */
export function exchangeEnvToken(): Promise<void> {
  const runningExchange = readEnvTokenExchange();
  if (runningExchange) {
    return runningExchange;
  }
  const envToken = AppStorage.envData(AUTH_JWT_TOKEN_ENV);
  const hasSession = hasStoredSession();
  if (!envToken || hasSession) {
    return Promise.resolve();
  }
  const regenerateUrl = readRegenerateUrl();
  if (!regenerateUrl) {
    console.error(`${LOG_PREFIX} window.env ${AUTH_JWT_TOKEN_ENV} is set but config.http.regenerateUrl is empty; the token is not used.`);
    return Promise.resolve();
  }
  const exchange = runEnvTokenExchange(envToken);
  writeEnvTokenExchange(exchange);
  return exchange;
}
/** Forgets the exchange of this page, so exchangeEnvToken runs again (tests). */
export function resetEnvTokenExchange(): void {
  writeEnvTokenExchange(undefined);
}
