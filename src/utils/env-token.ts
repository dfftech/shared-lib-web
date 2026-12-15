// env-token.ts
// A token given in window.env (REACT_APP_<APPNAMEKEY>_AUTH_JWT_TOKEN, set by env.js) signs the user in at load time.
// The token is decoded at once and the session started with its user (startSession), so authUserSignal comes from the
// token, not from a user saved earlier:
//   authUserSignal / AUTH_USER   id (id / userId / sub), email, name, mobile, pic, persona, roles of the decoded token
//   SESSION_INFO                 the whole decoded token
// The menu request reads that user (persona, roles), and screenAccessSignal follows the menu it loads.
//
// The token itself is NOT saved. It is sent once to config.http.regenerateUrl (Authorization: Bearer <env token>):
// the server sets the new token in the cookie that every request sends, and the session is started again with the
// claims of the new token. The exchange is skipped when the same user is already signed in (a refresh in the same tab:
// the cookie is set). Requests made meanwhile wait for it (ensureFreshToken). If it fails, the user is signed out.
// Without a regenerateUrl the user is still signed in from the token (a warning is logged).
//
//   window.env = { REACT_APP_ORG_AUTH_JWT_TOKEN: "<jwt>" };   // appNameKey "ORG"
//   http: { regenerateUrl: `${MS_URLS.sor}/jwt-regenerate` }
//
// Once per page for the shell and every MFE copy: the first copy decodes the token and signs in, the others get the
// user through the session sync (and do not sign in again later, not even after a log out).
import { JwtDecode } from "dff-util";
import type { AuthUser } from "../interfaces/app-types.ts";
import { endSession, startSession } from "../state/auth-service.ts";
import { markSessionChecked } from "../state/session-check.ts";
import { readRegenerateUrl, requestRegeneratedToken } from "./app-http.ts";
import { AppStorage } from "./app-storage.ts";
import { AUTH_USER, SESSION_INFO } from "./storage-keys.ts";
import { hasStoredSession, readEnvTokenExchange, writeEnvTokenExchange } from "./token-reader.ts";
/** window.env name part of the token: REACT_APP_<APPNAMEKEY>_AUTH_JWT_TOKEN. */
export const AUTH_JWT_TOKEN_ENV = "AUTH_JWT_TOKEN";
const LOG_PREFIX = "shared-lib-web:";
/** Claims of a decoded token. */
type TokenClaims = Record<string, unknown>;
/** Text of a claim, or undefined. */
function readClaimText(value: unknown): string | undefined {
  return typeof value === "string" || typeof value === "number" ? String(value) : undefined;
}
/** The signed-in user from the decoded token (claims that are missing stay undefined). */
export function buildUserFromPayload(payload: TokenClaims): AuthUser {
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
/** The claims of a token, or null when it can not be decoded (logged). */
function decodeToken(token: string): TokenClaims | null {
  try {
    const payload = JwtDecode(token) as unknown;
    return payload && typeof payload === "object" ? (payload as TokenClaims) : null;
  } catch (error) {
    console.error(`${LOG_PREFIX} window.env ${AUTH_JWT_TOKEN_ENV} can not be decoded as a JWT; it is not used.`, error);
    return null;
  }
}
/** Signs in with the user of decoded claims: SESSION_INFO = the claims, AUTH_USER / authUserSignal = their user. */
function startSessionFromClaims(payload: TokenClaims): void {
  // SESSION_INFO first: startSession tells the other library copies, which then read a complete session.
  AppStorage.setData(SESSION_INFO, payload);
  const user = buildUserFromPayload(payload);
  startSession(user);
}
/** The id (else the email) of a user; "" when it has neither. */
function readUserKey(user: AuthUser | null | undefined): string {
  return user?.id ?? user?.email ?? "";
}
/** true when this user is already signed in (AUTH_USER saved with the same id or email): its cookie is set. */
function isStoredUser(user: AuthUser): boolean {
  const hasSession = hasStoredSession();
  if (!hasSession) {
    return false;
  }
  const storedUser = AppStorage.getData(AUTH_USER) as AuthUser | null;
  const storedKey = readUserKey(storedUser);
  const userKey = readUserKey(user);
  return userKey.length > 0 && storedKey === userKey;
}
/** Sends the env token to regenerateUrl and starts the session again with the new token. Never throws. */
async function runEnvTokenExchange(envToken: string): Promise<void> {
  // The exchange is this page's session check (same regenerateUrl): the check on mount does not send a second one.
  markSessionChecked();
  try {
    const newToken = await requestRegeneratedToken(envToken);
    const payload = decodeToken(newToken);
    if (!payload) {
      throw new Error("jwt-regenerate: the new token can not be decoded");
    }
    // The next check waits a full interval from the new token.
    markSessionChecked();
    startSessionFromClaims(payload);
  } catch (error) {
    console.error(`${LOG_PREFIX} could not regenerate the window.env ${AUTH_JWT_TOKEN_ENV} (config.http.regenerateUrl); the user is signed out.`, error);
    endSession([], false);
  }
}
/** Starts the exchange of the env token when it is needed; a resolved promise when it is not. */
function startTokenExchange(envToken: string, user: AuthUser): Promise<void> {
  const isSignedIn = isStoredUser(user);
  if (isSignedIn) {
    return Promise.resolve();
  }
  const regenerateUrl = readRegenerateUrl();
  if (!regenerateUrl) {
    console.warn(`${LOG_PREFIX} window.env ${AUTH_JWT_TOKEN_ENV} is set but config.http.regenerateUrl is empty: the user is read from the token, but the token is not exchanged.`);
    return Promise.resolve();
  }
  return runEnvTokenExchange(envToken);
}
/**
 * Load time (called by SharedWebUiProvider): signs in with the user of window.env AUTH_JWT_TOKEN and exchanges the
 * token, see the top of this file. Returns the running (or finished) exchange; a resolved promise when there is
 * nothing to do.
 */
export function exchangeEnvToken(): Promise<void> {
  const runningExchange = readEnvTokenExchange();
  if (runningExchange) {
    // Done on this page already (by this or another library copy): the session sync brings its user here.
    return runningExchange;
  }
  const envToken = AppStorage.envData(AUTH_JWT_TOKEN_ENV);
  if (!envToken) {
    return Promise.resolve();
  }
  const payload = decodeToken(envToken);
  if (!payload) {
    const nothingToDo = Promise.resolve();
    writeEnvTokenExchange(nothingToDo);
    return nothingToDo;
  }
  const user = buildUserFromPayload(payload);
  const exchange = startTokenExchange(envToken, user);
  // Kept for the whole page before the sign in: the requests it starts (menu, branches) wait for the exchange, and no
  // other library copy signs in from the env token again.
  writeEnvTokenExchange(exchange);
  startSessionFromClaims(payload);
  return exchange;
}
/** Forgets the exchange of this page, so exchangeEnvToken runs again (tests). */
export function resetEnvTokenExchange(): void {
  writeEnvTokenExchange(undefined);
}
