// auth-service.ts
// Signed-in user, shared by AppHttp and the app. The token is NOT kept by the library: it lives in the cookie the
// server sets, and the browser sends it with every request (credentials "include"; readJwtToken reads a readable one).
//
//   startSession(user);                     // after login: saves AUTH_USER (sessionStorage); the token stays in the cookie
//   startSession(user, true);               // also saves REMEMBER_ME = true (localStorage)
//   isAuthenticatedSignal.value             // true / false
//   restoreSession();                       // after a refresh: signed in again when AUTH_USER / SESSION_INFO is saved
//   endSession();                           // log out (LANG, THEME ... are kept)
//   endSession([BRANCH_ID]);                // log out, also keeps the listed AppStorage keys
//
// Microfrontends: each one bundles its own copy of the library. startSession / endSession fire SESSION_EVENT, and
// every other copy (startSessionSync, started by the provider) applies it: an auth MFE signs in -> the shell is signed in.

import { computed, signal } from "@preact/signals-react";
import type { AuthUser } from "../interfaces/app-types.ts";
import { AppStorage } from "../utils/app-storage.ts";
import { resetSessionId } from "../utils/session-id.ts";
import { AUTH_USER, BRANCH_ID, REMEMBER_ME, SESSION_EVENT, TOKEN } from "../utils/storage-keys.ts";
import { hasStoredSession, readJwtToken } from "../utils/token-reader.ts";
import { clearBranch, forgetAppliedBranches, restoreBranch } from "./branch-service.ts";
import { uiConfigSignal } from "./signals.ts";

export const DEFAULT_TOKEN_KEY = TOKEN;
export const AUTH_USER_KEY = AUTH_USER;

/** The signed-in user, or null. */
export const authUserSignal = signal<AuthUser | null>(null);

/** true between startSession / restoreSession and endSession (the token itself is in the cookie). */
const isSignedInSignal = signal<boolean>(false);

function readIsAuthenticated(): boolean {
  return isSignedInSignal.value;
}

/** true when a user is signed in. */
export const isAuthenticatedSignal = computed(readIsAuthenticated);

/** Id of this copy of the library: its own session events are not applied again. */
const randomNumber = Math.random();
const LIBRARY_COPY_ID = String(randomNumber);

/** What SESSION_EVENT carries. */
interface SessionEventDetail {
  isSignedIn?: boolean;
  copyId?: string;
}

let isSessionSyncStarted = false;

/** Tells every other library copy on the page that the session started or ended. */
function notifySessionChanged(isSignedIn: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  const detail: SessionEventDetail = { isSignedIn: isSignedIn, copyId: LIBRARY_COPY_ID };
  const eventInit = { detail: detail };
  const sessionEvent = new CustomEvent(SESSION_EVENT, eventInit);
  window.dispatchEvent(sessionEvent);
}

/** Name of the token key (config.http.tokenKey, default "TOKEN"): the token cookie is "<APPNAMEKEY>-<key>" or "<key>". */
export function readTokenKey(): string {
  const config = uiConfigSignal.value;
  return config?.http?.tokenKey ?? DEFAULT_TOKEN_KEY;
}

/** The token from the cookie without a "Bearer " prefix (readJwtToken); "" when missing or HttpOnly. */
export function readAccessToken(): string {
  return readJwtToken();
}

/**
 * Signs in after login: saves the user (AUTH_USER, sessionStorage). No token: the server keeps it in the cookie.
 * isRemembered only saves the REMEMBER_ME preference (localStorage), for example to pre-tick the box on the login
 * form next time.
 */
export function startSession(user: AuthUser | null, isRemembered: boolean = false): void {
  AppStorage.setData(AUTH_USER_KEY, user);
  AppStorage.setData(REMEMBER_ME, isRemembered);
  // The user first: whatever runs on sign in (branches, menu) already reads the user.
  authUserSignal.value = user;
  isSignedInSignal.value = true;
  notifySessionChanged(true);
}

/**
 * Reads a saved session (sessionStorage): signed in when AUTH_USER or SESSION_INFO is saved (the token is in the
 * cookie). Called by SharedWebUiProvider and when another library copy signs in.
 */
export function restoreSession(): void {
  restoreBranch();
  const hasSession = hasStoredSession();
  if (!hasSession) {
    return;
  }
  const storedUser = AppStorage.getData(AUTH_USER_KEY);
  authUserSignal.value = storedUser && typeof storedUser === "object" ? (storedUser as AuthUser) : null;
  isSignedInSignal.value = true;
}

/** Runs first in endSession, while the token is still saved (AppHttp sets it: POST config.http.signoutUrl). */
let signoutHandler: (() => void) | null = null;

/** Sets the function endSession calls before it clears the session (AppHttp registers its sign-out request). */
export function setSignoutHandler(handler: () => void): void {
  signoutHandler = handler;
}

/** Sends the browser to config.http.logoutUrl (replace: Back does not return to the signed-in page). */
export function redirectToLogoutUrl(): void {
  const config = uiConfigSignal.peek();
  const logoutUrl = config?.http?.logoutUrl;
  const hasWindow = typeof window !== "undefined";
  if (!logoutUrl || !hasWindow) {
    return;
  }
  window.location.replace(logoutUrl);
}

/**
 * Logs out: tells the server (config.http.signoutUrl, so it expires the HttpOnly token cookie), clears token, user and
 * app storage (except keepKeys), starts a new session id and goes to config.http.logoutUrl when it is set
 * (isRedirect = false stays on the page).
 */
export function endSession(keepKeys: string[] = [], isRedirect: boolean = true): void {
  if (signoutHandler) {
    signoutHandler();
  }
  AppStorage.clearData(keepKeys);
  const isBranchKept = keepKeys.includes(BRANCH_ID);
  if (!isBranchKept) {
    clearBranch();
  }
  // The next sign-in selects a branch again, even when the app passes the same branch list.
  forgetAppliedBranches();
  isSignedInSignal.value = false;
  authUserSignal.value = null;
  resetSessionId();
  notifySessionChanged(false);
  if (isRedirect) {
    redirectToLogoutUrl();
  }
}

/** Another library copy started or ended the session: read it from AppStorage (sign in) or clear it here (sign out). */
export function handleSessionEvent(event: Event): void {
  const detail = (event as CustomEvent<SessionEventDetail>).detail;
  const isOwnEvent = detail?.copyId === LIBRARY_COPY_ID;
  if (!detail || isOwnEvent) {
    return;
  }
  if (detail.isSignedIn) {
    restoreSession();
    return;
  }
  forgetAppliedBranches();
  isSignedInSignal.value = false;
  authUserSignal.value = null;
}

/** Starts following the session events of the other library copies (once; called by SharedWebUiProvider). */
export function startSessionSync(): void {
  const hasWindow = typeof window !== "undefined";
  if (!hasWindow || isSessionSyncStarted) {
    return;
  }
  isSessionSyncStarted = true;
  window.addEventListener(SESSION_EVENT, handleSessionEvent);
}
