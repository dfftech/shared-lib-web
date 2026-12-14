// app-init.service.ts
// Fills the signals of app-init-signals.ts (config.ts passes them to the provider):
//   companySignal     -> sor /company-details (its "locales" are the supported languages)
//   themesSignal      -> sor /theme-data?query=theme.<company theme> (after the company details)
//   supportLangSignal -> the "locales" of the same company details reply (no separate language call)
// An MFE first looks in localStorage: the shell (or the spa) saved the company details (COMPANY_DETAILS) and the theme pair
// (THEME_DATA) there. What is found is used as it is; the API is called only for what is missing (for example when this
// MFE runs alone), and for a saved theme pair that belongs to another company theme (for example after a tenant change).
// startConfigData() is started once by mfe-page.tsx (useEffect) and returns the cleanup.
import { AppHttp, DEFAULT_COMPANY_THEME, readCompanyDetails, readCompanyThemeName, unwrapData, readSavedCompanyDetails, readThemePair, isValidCustomTheme, type CompanySource, type CustomTheme, type CustomThemesModule, type LangSource, type LanguageRowType } from "shared-lib-web";
import { MS_URLS } from "../config.ts";
import { companySignal, supportLangSignal, themesSignal } from "./app-init-signals.ts";
/** true once the theme JSON was requested (one request, also with StrictMode). */
let isThemeRequested = false;
/** The theme name of a company details reply ({...} or { data: {...} }): theme, else tenant, else "default". */
function readThemeName(reply: unknown): string {
  const details = readCompanyDetails(reply);
  return readCompanyThemeName(details);
}
/** true when a saved entry is a valid theme of the company theme: named "org" or "org-<anything>" (the library's rule). */
function isThemeOfName(theme: CustomTheme, themeName: string): boolean {
  const isValid = isValidCustomTheme(theme);
  if (!isValid) {
    return false;
  }
  return theme.name === themeName || theme.name.startsWith(`${themeName}-`);
}

/**
 * The theme pair saved in localStorage (THEME_DATA, by the shell or an earlier visit) when it belongs to this company
 * theme; null when none is saved or it is the pair of another company theme.
 */
function readSavedThemes(themeName: string): CustomTheme[] | null {
  const savedThemes = readThemePair();
  if (!savedThemes || savedThemes.length === 0) {
    return null;
  }
  for (const theme of savedThemes) {
    const isOwnTheme = isThemeOfName(theme, themeName);
    if (!isOwnTheme) {
      return null;
    }
  }
  return savedThemes;
}

/**
 * The theme JSON of the company theme: the pair saved in localStorage when it belongs to this theme, else GET sor
 * /theme-data?query=theme.<themeName>: its light + dark theme, isDark tells them apart. An error or no content: [] (the library logs it and uses DaisyUI light / dark).
 */
async function loadThemeFile(themeName: string): Promise<void> {
  if (isThemeRequested) {
    return;
  }
  isThemeRequested = true;
  const trimmedName = themeName.trim();
  const baseName = trimmedName.toLowerCase();
  const savedThemes = readSavedThemes(baseName);
  if (savedThemes) {
    themesSignal.value = savedThemes;
    return;
  }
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
/** The company details saved in localStorage, else GET them once (sor /company-details); then the theme JSON of its theme. On an error: {} and DaisyUI. */
async function loadCompany(): Promise<void> {
  if (isCompanyRequested) {
    return;
  }
  isCompanyRequested = true;
  const savedDetails = readSavedCompanyDetails();
  if (savedDetails) {
    companySignal.value = savedDetails;
    const savedLocaleRows = readLocaleRows(savedDetails);
    await loadSupportLanguages(savedLocaleRows);
    const savedThemeName = readThemeName(savedDetails);
    await loadThemeFile(savedThemeName);
    return;
  }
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
/** Stops every follower started by startConfigData. */
function stopAll(stoppers: Array<() => void>): void {
  for (const stop of stoppers) {
    stop();
  }
}

/** For useEffect in mfe-page.tsx: languages, company details, themes and texts of this MFE. Returns the cleanup. */
export function startConfigData(): () => void {
  // The theme JSON is loaded after the company details (it needs their "theme").
  void loadCompany();
  return stopAll.bind(null, []);
}
