// config.ts — the config of this MFE (each MFE has its own copy; keep the common parts the same in every project).
// Same appNameKey ("ORG") in the shell and every MFE, so they all read the same localStorage keys:
//   ORG-THEME  light or dark (user pick)       ORG-LANG  the language     ORG-LAYOUT_CHOICE  the shell layout
// <SharedWebUiProvider type="mfe" config={config}> applies the saved theme and language on mount.
// No menu, no branches, no logos, no appName (type "mfe": the shell owns them); the MFE has page layouts only.
// Everything loaded is a signal, like in the shell: loadLocale: localeSignal, loadTheme: themesSignal,
// loadSupportLanguages: supportLangSignal — filled by startConfigData() (mfe-page.tsx).

import { signal } from "@preact/signals-react";
import {
  AppHttp,
  DEFAULT_COMPANY_THEME,
  fillLocaleBundle,
  readCompanyDetails,
  readCompanyThemeName,
  readContent,
  readEnvData,
  toAbsoluteUrl,
  type CompanySource,
  type CustomThemesModule,
  type LangSource,
  type LocaleBundle,
  type LocaleModule,
  type UiConfig,
} from 'shared-lib-web';

/** Key / base name, the same in the shell and every MFE: ORG-THEME, ORG-LANG ... */
export const APP_NAME_KEY = '<ORGNAME>';

/** Service name prefix: "ORG" -> /org-api. */
const APP_API_KEY = APP_NAME_KEY.toLowerCase();

/**
 * window.env.REACT_APP_ORG_API_BASE_URL, else "/api" on the page's site. Inside the shell: the shell's env.js (the
 * shell's backend); alone (npm run dev): this MFE's public/env.js.
 */
const envBaseUrl = readEnvData(APP_NAME_KEY, "API_BASE_URL");
const API_BASE_URL = toAbsoluteUrl(envBaseUrl ?? "/api");

/** Service paths (AppHttp adds the base URL). */
export const MsUrl = {
  main: `/${APP_API_KEY}-api`,
  sor: `/${APP_API_KEY}-sor`,
  utils: `/${APP_API_KEY}-util`,
};

/** The supported languages (backend reply): null until it arrives. */
export const supportLangSignal = signal<LangSource | null>(null);

/** The texts per language ({ "en-US": {...} }): the library asks for codes, startConfigData() loads them. */
export const localeSignal = signal<LocaleBundle | null>(null);

/** The theme JSON (sor /content-load?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);
/** The company details (sor /company-details, shared with the shell: one request per page): its "theme" picks the
 * light / dark pair. null until loaded. */
export const companySignal = signal<CompanySource | null>(null);

/** true once the languages were requested (one request, also with StrictMode). */
let isLanguageRequested = false;

/** GET the languages once (sor /load/LANG?active=true). On an error the default language stays. */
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
/** Stops every follower started by startConfigData. */
function stopAll(stoppers: Array<() => void>): void {
  for (const stop of stoppers) {
    stop();
  }
}

/** For useEffect in mfe-page.tsx: languages, company details (then its theme) and texts of this MFE. Returns the cleanup. */
export function startConfigData(): () => void {
  void loadLanguages();
  void loadCompany();
  const stopTexts = fillLocaleBundle(localeSignal, loadTexts);
  return stopAll.bind(null, [stopTexts]);
}

export const config: UiConfig = {
  appNameKey: APP_NAME_KEY,
  // No defaultLanguage: the first visit uses the browser / system language (when listed), else en-US.
  // The texts as a signal: { "en-US": {...}, ... }; the library asks for languages, the app loads them.
  loadLocale: localeSignal,
  // The languages as a signal: every new value is shown at once (null = no list yet).
  loadSupportLanguages: supportLangSignal,
  // Theme JSON as a signal (sor /content-load?query=theme.<company theme>): the light + dark theme of the company theme
  // (company details "theme", for example "org"), picked by isDark. No company theme / not found: DaisyUI light / dark.
  loadTheme: themesSignal,
  // The company details: only its "theme" matters here (the light / dark pair; the shell shows the brand).
  loadCompanyDetails: companySignal,
  // The MFEs have no app header: no settings button, no menu.
  // pageMode "path" like the shell: openPage("/profiles") / PageLink here change the path (/profiles), so single-spa
  // in the shell mounts that MFE (without it an MFE would write ?page=profiles).
  layout: { showMenu: false, showScrollToTop: true, toastPosition: "top-end", pageMode: "path" },
  http: {
    baseUrl: API_BASE_URL,
    regenerateUrl: `${MsUrl.utils}/jwt-regenerate`,   // JwtValid false -> new token; error -> log out
    // OtpModal: send { userid } / verify { otp, oid, uid }; "Resend code" after resendSeconds.
    otp: { sendUrl: `${MsUrl.sor}/otp-send`, verifyUrl: `${MsUrl.sor}/otp-verify`, resendSeconds: 180 },
  },
};
