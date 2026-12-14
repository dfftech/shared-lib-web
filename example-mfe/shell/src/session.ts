// session.ts — sign in / out and the data of the config signals (config.ts):
//   supportLangSignal the "locales" of the same company details reply (no separate language call)
//   themesSignal the theme JSON: light + dark of the company theme (sor /theme-data?query=theme.<company theme>), loaded once on start
//   companySignal the company details (app name, company name, favicon, logo), loaded once on start
//   navSignal   the menu, loaded when a user is signed in (also after a refresh), null again on sign out
// startAppInit() is started once in shell.tsx (after the provider saved the config, which AppHttp reads).

import { effect } from "@preact/signals-react";
import {
  AppHttp,
  DEFAULT_COMPANY_THEME,
  authUserSignal,
  currentPageSignal,
  endSession,
  isAuthenticatedSignal,
  openPage,
  readCompanyDetails,
  readCompanyThemeName,
  unwrapData,
  type CompanySource,
  type CustomThemesModule,
  type LangSource, type LanguageRowType,
  type MenuSource,
} from 'shared-lib-web';
import { companySignal, MS_URLS, navSignal, supportLangSignal, themesSignal } from './config.ts';
import { findAuthRoute } from './mfe.ts';

/** true once the theme JSON was requested (one request, also with StrictMode). */
let isThemeRequested = false;
/** The theme name of a company details reply ({...} or { data: {...} }): theme, else tenant, else "default". */
function readThemeName(reply: unknown): string {
  const details = readCompanyDetails(reply);
  return readCompanyThemeName(details);
}
/**
 * GET the theme JSON of the company theme (sor /theme-data?query=theme.<themeName>): its light + dark theme, isDark
 * tells them apart. An error or no content: [] (the library logs it and uses DaisyUI light / dark).
 */
async function loadThemeFile(themeName: string): Promise<void> {
  if (isThemeRequested) {
    return;
  }
  isThemeRequested = true;
  if (!themeName) {
    themesSignal.value = [];
    return;
  }
  const query = `theme.${themeName}`;
  try {
    const reply = await AppHttp.GetShared(`${MS_URLS.sor}/theme-data`, { query: query });
    const themes = unwrapData(reply) as CustomThemesModule | null;
    themesSignal.value = themes ?? [];
  } catch {
    themesSignal.value = [];
  }
}

/** Stops every follower started by startAppInit. */
function stopAll(stoppers: Array<() => void>): void {
  for (const stop of stoppers) {
    stop();
  }
}

/** The session whose menu is loaded ("" = signed out); StrictMode starts things twice. */
let loadedSession: string | undefined = undefined;

/** One company locale as a language row: a code string becomes { code }. */
function toLanguageRow(locale: LanguageRowType | string): LanguageRowType {
  return typeof locale === "string" ? { code: locale } : locale;
}
/** The languages of a company details reply ({...} or { data: {...} }): its "locales" rows (a code string becomes { code }). */
function readLocaleRows(reply: unknown): LanguageRowType[] {
  const locales = readCompanyDetails(reply)?.locales ?? [];
  return locales.map(toLanguageRow);
}

/** The supported languages: GET sor /support-languages (one shared request per page). On an error: the "locales" of the company details. */
async function loadSupportLanguages(fallbackRows: LanguageRowType[] | null): Promise<void> {
  try {
    const reply = await AppHttp.GetShared(`${MS_URLS.sor}/support-languages`);
    supportLangSignal.value = reply as LangSource;
  } catch {
    supportLangSignal.value = fallbackRows;
  }
}

/** true once the company details were requested (one request, also with StrictMode). */
let isCompanyRequested = false;
/** GET the company details once (sor /company-details), then the theme JSON of its theme. On an error: {} and DaisyUI. */
async function loadCompany(): Promise<void> {
  if (isCompanyRequested) {
    return;
  }
  isCompanyRequested = true;
  try {
    const reply = await AppHttp.GetShared(`${MS_URLS.sor}/company-details`);
    companySignal.value = reply as CompanySource;
    const localeRows = readLocaleRows(reply);
    await loadSupportLanguages(localeRows);
    const themeName = readThemeName(reply);
    await loadThemeFile(themeName);
  } catch {
    companySignal.value = {};
    await loadSupportLanguages(null);
    await loadThemeFile(DEFAULT_COMPANY_THEME);
  }
}

/** Persona and roles of the menu request when the signed-in user has none. */
const DEFAULT_PERSONA = "admin";
const DEFAULT_ROLES = ["ADMIN_ADMIN"];

/** GET the menu: null first (skeleton), an empty menu on an error. */
async function loadNav(): Promise<void> {
  navSignal.value = null;
  try {
    const user = authUserSignal.peek();
    const persona = user?.persona ?? DEFAULT_PERSONA;
    const roles = user?.roles ?? DEFAULT_ROLES;
    const roleText = roles.join(",");
    const reply = await AppHttp.Get(`${MS_URLS.util}/authorization/${persona}`, { roles: roleText });
    navSignal.value = reply as MenuSource;
  } catch {
    navSignal.value = [];
  }
}

/**
 * The key of the current session: "" signed out, else the user id (or "signed-in").
 * Not the JWT: it lives in an HttpOnly cookie that JavaScript cannot read (readJwtToken() is "" before and after
 * sign in), so comparing tokens would never see the sign in and the menu would not load.
 */
function readSessionKey(): string {
  if (!isAuthenticatedSignal.value) {
    return "";
  }
  const user = authUserSignal.value;
  return String(user?.id ?? user?.email ?? "signed-in");
}

/** Signed in -> load the menu; signed out -> remove it. */
function followSession(): void {
  const sessionKey = readSessionKey();
  if (sessionKey === loadedSession) {
    return;
  }
  loadedSession = sessionKey;
  if (sessionKey) {
    void loadNav();
    return;
  }
  navSignal.value = null;
}

/** The signed-out page when the auth entry of env.mfe.js has no path. */
const DEFAULT_AUTH_PAGE = "/auth";

/** The query values of the auth page: ?page=login. */
const LOGIN_VALUES = { page: "login" };

/** The home page with a token: opened after sign in (when no page was asked for) and for "/" while signed in. */
export const SIGNED_IN_HOME = "/dashboard";

/** The bare address of the site. */
const ROOT_PATH = "/";

/** The page asked for while signed out (opened after sign in); "" = home. */
let pageAfterSignIn = "";

/** The last sign-in state followSignInAddress saw (undefined = not started yet). */
let lastSignedIn: boolean | undefined = undefined;

/** The page while nobody is signed in: the path of the auth MFE in env.mfe.js ("/auth"), shown as /auth?page=login. */
export function readAuthPage(): string {
  const authRoute = findAuthRoute();
  return authRoute?.path ?? DEFAULT_AUTH_PAGE;
}

/** Replaces the address (no extra history entry, so Back does not return to the auth page or a signed-out page). */
function replacePage(page: string, extraValues: Record<string, string> = {}): void {
  const options = { isReplace: true };
  openPage(page, extraValues, options);
}

/**
 * The address follows the session — without a token home is /auth?page=login, with a token home is /dashboard:
 *   signed out (log out, or a visit without a session) -> /auth?page=login; a page asked for at start is remembered
 *   signed in -> the remembered page, else /dashboard (after a log out the next user starts at /dashboard)
 */
function followSignInAddress(): void {
  const isSignedIn = isAuthenticatedSignal.value;
  if (isSignedIn === lastSignedIn) {
    return;
  }
  const isFirstRun = lastSignedIn === undefined;
  lastSignedIn = isSignedIn;
  const page = currentPageSignal.peek();
  const authPage = readAuthPage();
  if (!isSignedIn) {
    const isAuthPage = page === authPage;
    const isRootAddress = window.location.pathname === ROOT_PATH;
    const isRemembered = isFirstRun && !isAuthPage && !isRootAddress;
    pageAfterSignIn = isRemembered ? page : "";
    replacePage(authPage, LOGIN_VALUES);
    return;
  }
  if (isFirstRun && page !== authPage) {
    return;
  }
  const nextPage = pageAfterSignIn || SIGNED_IN_HOME;
  pageAfterSignIn = "";
  replacePage(nextPage);
}

/** Signed in at the bare "/" (a "Home" menu link, a bookmark): -> /dashboard. Runs on every page change. */
function followSignedInHome(): void {
  const isSignedIn = isAuthenticatedSignal.value;
  const page = currentPageSignal.value;
  const isRootAddress = window.location.pathname === ROOT_PATH;
  if (isSignedIn && isRootAddress && page) {
    replacePage(SIGNED_IN_HOME);
  }
}

/** For useEffect in shell.tsx: texts, themes and languages now, the menu with every sign in / out. Returns the cleanup. */
export function startAppInit(): () => void {
  // The theme JSON is loaded after the company details (it needs their "theme").
  void loadCompany();
  const stopSession = effect(followSession);
  const stopAddress = effect(followSignInAddress);
  const stopHome = effect(followSignedInHome);
  return stopAll.bind(null, [stopSession, stopAddress, stopHome]);
}

export function signOut(): void {
  endSession([], false);
}
