// app-init.service.ts
// Fills the signals of app-init-signals.ts:
//   texts and themes  -> localeSignal (the languages the library asks for: sor /content-load?query=locales.<code>), themesSignal (sor /content-load?query=theme.<company theme>, after the company details)
//   on start              -> supportLangSignal, companySignal (sor /company-details)
//   signed in (or restored after a refresh) -> branchSignal, then navSignal (the menu request sends x-branch-id)
//   signed out            -> branchSignal and navSignal back to null
// The provider shows every new value at once. The requests go to the real services (http.baseUrl / window.env API_BASE_URL).
import { effect } from "@preact/signals-react";
import { AppHttp, DEFAULT_COMPANY_THEME, authUserSignal, readCompanyDetails, readCompanyThemeName, readContent, fillLocaleBundle, isAuthenticatedSignal, readJwtToken, type BranchSource, type CompanySource, type CustomThemesModule, type LangSource, type LocaleModule, type MenuSource } from "shared-lib-web";
import { MsUrl } from "../config.ts";
import { branchSignal, supportLangSignal, navSignal, localeSignal, themesSignal, companySignal } from "./app-init-signals.ts";

/** The texts of one language: sor /content-load?query=locales.<code> (the groups inside: { "ui": {...}, "nav": {...} }). */
async function loadTexts(languageCode: string): Promise<LocaleModule> {
  const query = `locales.${languageCode}`;
  const reply = await AppHttp.GetShared(`${MsUrl.sor}/content-load`, { query: query });
  const messages = readContent(reply, query);
  return messages as LocaleModule;
}

/** true once the theme JSON was requested (one request, also with StrictMode). */
let isThemeRequested = false;
/** The theme name of a company details reply ({...} or { data: {...} }): theme, else tenant, else "default". */
function readThemeName(reply: unknown): string {
  const details = readCompanyDetails(reply);
  return readCompanyThemeName(details);
}
/**
 * GET the theme JSON of the company theme (sor /content-load?query=theme.<themeName>): its light + dark theme, isDark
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
    const reply = await AppHttp.GetShared(`${MsUrl.sor}/content-load`, { query: query });
    const themes = readContent(reply, query) as CustomThemesModule | null;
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

/** The token whose branches and menu are loaded ("" = signed out); StrictMode starts things twice. */
let loadedToken: string | undefined = undefined;

/** true once the company details were requested (one request, also with StrictMode). */
let isCompanyRequested = false;
/** GET the company details once (sor /company-details), then the theme JSON of its theme. On an error: {} and DaisyUI. */
async function loadCompany(): Promise<void> {
  if (isCompanyRequested) {
    return;
  }
  isCompanyRequested = true;
  try {
    const reply = await AppHttp.GetShared(`${MsUrl.sor}/company-details`);
    companySignal.value = reply as CompanySource;
    const themeName = readThemeName(reply);
    await loadThemeFile(themeName);
  } catch {
    companySignal.value = {};
    await loadThemeFile(DEFAULT_COMPANY_THEME);
  }
}

/** true once the languages were requested (only one request, also with StrictMode). */
let isLanguageRequested = false;

/** GET the languages. On an error the default language stays. */
async function loadLanguages(): Promise<void> {
  if (isLanguageRequested) {
    return;
  }
  isLanguageRequested = true;
  try {
    const reply = await AppHttp.GetShared(`${MsUrl.sor}/load/LANG`, { active: true });
    supportLangSignal.value = reply as LangSource;
  } catch {
    supportLangSignal.value = null;
  }
}

/** GET the branches (no switcher on an error). */
async function loadBranches(): Promise<void> {
  try {
    const user = authUserSignal.peek();
    const reply = await AppHttp.Get(`${MsUrl.sor}/load/BRANCHS`, { profile: user?.id ?? "" });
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
    const reply = await AppHttp.Get(`${MsUrl.utils}/authorization/${persona}`, { roles: roleText });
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

/** Signed in -> load branches and menu; signed out -> remove them. */
function followSession(): void {
  const isSignedIn = isAuthenticatedSignal.value;
  const token = isSignedIn ? readJwtToken() : "";
  if (token === loadedToken) {
    return;
  }
  loadedToken = token;
  if (isSignedIn) {
    void loadSessionData();
    return;
  }
  branchSignal.value = null;
  navSignal.value = null;
}

/** For useEffect in root.tsx (after the provider saved the config, which AppHttp reads). Returns the cleanup. */
export function startAppInit(): () => void {
  void loadLanguages();
  // The theme JSON is loaded after the company details (it needs their "theme").
  void loadCompany();
  const stopTexts = fillLocaleBundle(localeSignal, loadTexts);
  const stopSession = effect(followSession);
  return stopAll.bind(null, [stopTexts, stopSession]);
}
