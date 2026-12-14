// app-init.service.ts
// Fills the signals of app-init-signals.ts:
//   themes  -> themesSignal (sor /theme-data?query=theme.<company theme>, after the company details)
//   on start              -> companySignal + supportLangSignal (sor /company-details and its "locales")
//   signed in (or restored after a refresh) -> branchSignal, then navSignal (the menu request sends x-branch-id)
//   signed out            -> branchSignal and navSignal back to null
// The provider shows every new value at once. The requests go to the real services (http.baseUrl / window.env API_BASE_URL).
import { effect } from "@preact/signals-react";
import { AppHttp, DEFAULT_COMPANY_THEME, authUserSignal, readCompanyDetails, readCompanyThemeName, unwrapData, isAuthenticatedSignal, type BranchSource, type CompanySource, type CustomThemesModule, type MenuSource, type LangSource, type LanguageRowType } from "shared-lib-web";
import { MS_URLS } from "../config.ts";
import { branchSignal, navSignal, themesSignal, companySignal, supportLangSignal } from "./app-init-signals.ts";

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

/** The session whose branches and menu are loaded ("" = signed out); StrictMode starts things twice. */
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

/** GET the branches (no switcher on an error). */
async function loadBranches(): Promise<void> {
  try {
    const user = authUserSignal.peek();
    const reply = await AppHttp.Get(`${MS_URLS.sor}/load/BRANCHS`, { profile: user?.id ?? "" });
    branchSignal.value = reply as BranchSource;
  } catch {
    branchSignal.value = null;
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

/** After sign in: the branches first (the provider selects one), then the menu. */
async function loadSessionData(): Promise<void> {
  await loadBranches();
  await loadNav();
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

/** Signed in -> load branches and menu; signed out -> remove them. */
function followSession(): void {
  const sessionKey = readSessionKey();
  if (sessionKey === loadedSession) {
    return;
  }
  loadedSession = sessionKey;
  if (sessionKey) {
    void loadSessionData();
    return;
  }
  branchSignal.value = null;
  navSignal.value = null;
}

/** For useEffect in root.tsx (after the provider saved the config, which AppHttp reads). Returns the cleanup. */
export function startAppInit(): () => void {
  // The theme JSON is loaded after the company details (it needs their "theme").
  void loadCompany();
  const stopSession = effect(followSession);
  return stopAll.bind(null, [stopSession]);
}
