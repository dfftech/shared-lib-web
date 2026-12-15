// session-check.ts
// Logs out a session whose token cookie is gone.
//
// The signed-in user is kept in sessionStorage (<APPNAMEKEY>-AUTH_USER) until the tab closes, but the token is an HttpOnly
// cookie that expires on its own, and JavaScript can not see whether it still exists. So the cookie is checked through the
// server: GET config.http.regenerateUrl is sent with the cookie and answers 401 when the token is missing or no longer
// valid (a valid one is renewed). A stored user + 401 = expired session: the session is cleared (endSession, no page reload,
// so the toast stays), a warning toast is shown, and the app goes to its signed-out screen (an app that follows
// isAuthenticatedSignal, like the shell, opens its auth page).
//
// Runs on start / reload, on every page change (a menu click) and when the tab becomes visible again, at most once a
// minute per page (shared by every library copy, so a shell and its microfrontends do not repeat it). Only a real 401
// logs out: a network error or a 5xx leaves the session alone. Not set (no regenerateUrl): nothing runs.
// A window.env AUTH_JWT_TOKEN exchange counts as a check (markSessionChecked): it calls the same regenerateUrl.
//
//   <SharedWebUiProvider config={config}>   // starts it; config.http.regenerateUrl = `${MS_URLS.sor}/jwt-regenerate`
//   await checkSession();                   // or check by hand (true = the session was expired and cleared)

import { effect } from "@preact/signals-react";
import { translate } from "../i18n/translator.ts";
import { AppHttp, readHttpCredentials, readRegenerateUrl } from "../utils/app-http.ts";
import { AppStorage } from "../utils/app-storage.ts";
import { AUTH_USER } from "../utils/storage-keys.ts";
import { endSession } from "./auth-service.ts";
import { currentPageSignal } from "./signals.ts";
import { ShowToast } from "./toast-service.ts";

/** Minimum time between two checks. */
export const SESSION_CHECK_INTERVAL_MS = 60_000;

/** Status of the regenerate service when the token cookie is missing or no longer valid. */
const UNAUTHORIZED = 401;

/** Page-wide state (Symbol.for): one check at a time and one per interval, for the shell and every MFE copy. */
const SESSION_CHECK_KEY = Symbol.for("shared-lib-web:session-check");

interface SessionCheckState {
  lastCheckAt: number;
  isChecking: boolean;
}

/** The page-wide state (created by the first copy that needs it). */
function readCheckState(): SessionCheckState {
  const holder = globalThis as unknown as Record<symbol, SessionCheckState | undefined>;
  let state = holder[SESSION_CHECK_KEY];
  if (!state) {
    state = { lastCheckAt: 0, isChecking: false };
    holder[SESSION_CHECK_KEY] = state;
  }
  return state;
}

/** Forgets the last check, so the next one runs at once (used by tests). */
export function resetSessionCheck(): void {
  const state = readCheckState();
  state.lastCheckAt = 0;
  state.isChecking = false;
}

/**
 * Counts as a check done now, for the shell and every MFE copy: the next one waits an interval. The window.env token
 * exchange calls this, because it sends the token to the same regenerateUrl. Without it, the check that runs on mount
 * would send a second GET before the exchange has set the cookie, get a 401 and log the user out.
 */
export function markSessionChecked(): void {
  const state = readCheckState();
  state.lastCheckAt = Date.now();
}

/** true when a signed-in user is saved (AUTH_USER); "null" and "undefined" count as missing. */
function hasStoredUser(): boolean {
  const storedText = AppStorage.getText(AUTH_USER);
  const isSet = storedText.length > 0 && storedText !== "null" && storedText !== "undefined";
  return isSet;
}

/** The HTTP status of GET regenerateUrl (the cookie is sent), or null when the request failed. */
async function readRegenerateStatus(regenerateUrl: string): Promise<number | null> {
  try {
    const fullUrl = AppHttp.FullUrl(regenerateUrl);
    const response = await fetch(fullUrl, { credentials: readHttpCredentials() });
    return response.status;
  } catch {
    return null;
  }
}

/** Clears the session (no reload) and tells the user why. */
function expireSession(): void {
  const message = translate("ui.sessionExpired");
  endSession([], false);
  ShowToast(message, "warning");
}

/**
 * Asks the server once (not more than once an interval): a stored user without a valid token cookie is logged out.
 * Returns true when the session was expired and cleared.
 */
export async function checkSession(): Promise<boolean> {
  const regenerateUrl = readRegenerateUrl();
  const state = readCheckState();
  if (regenerateUrl.length === 0 || state.isChecking || !hasStoredUser()) {
    return false;
  }
  const now = Date.now();
  if (now - state.lastCheckAt < SESSION_CHECK_INTERVAL_MS) {
    return false;
  }
  state.lastCheckAt = now;
  state.isChecking = true;
  const status = await readRegenerateStatus(regenerateUrl);
  state.isChecking = false;
  // The user may have signed out (or in again) while the server answered: look again before logging out.
  const isExpired = status === UNAUTHORIZED && hasStoredUser();
  if (isExpired) {
    expireSession();
  }
  return isExpired;
}

/** Effect: runs at start and again on every page change (the page is read, so a new page runs it). */
function checkOnPageChange(): void {
  const page = currentPageSignal.value;
  if (page !== undefined) {
    void checkSession();
  }
}

/** The tab came back (for example after a long time in the background): check. */
function checkOnVisible(): void {
  if (document.visibilityState === "visible") {
    void checkSession();
  }
}

/** Stops the page-change effect and the visibility listener. */
function stopSessionCheck(stopPageEffect: () => void): void {
  stopPageEffect();
  document.removeEventListener("visibilitychange", checkOnVisible);
}

/** Starts the checks (SharedWebUiProvider does this on mount) and returns the cleanup. */
export function startSessionCheck(): () => void {
  const stopPageEffect = effect(checkOnPageChange);
  document.addEventListener("visibilitychange", checkOnVisible);
  return stopSessionCheck.bind(null, stopPageEffect);
}
