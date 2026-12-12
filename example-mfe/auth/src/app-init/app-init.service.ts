// app-init.service.ts
// Fills the signals of app-init-signals.ts (config.ts passes them to the provider):
//   companySignal     -> sor /company-details (its "locales" are the supported languages)
//   themesSignal      -> sor /content-load?query=theme.<company theme> (after the company details)
//   supportLangSignal -> the "locales" of the same company details reply (no separate language call)
// An MFE first looks in localStorage: the shell (or the spa) saved the company details (COMPANY_DETAILS) and the theme pair
// (THEME_DATA) there, so the API is called only for what is missing (for example when this MFE runs alone).
// startConfigData() is started once by mfe-page.tsx (useEffect) and returns the cleanup.
import { AppHttp, DEFAULT_COMPANY_THEME, readCompanyDetails, readCompanyThemeName, unwrapData, readSavedCompanyDetails, readThemePair, type CompanySource, type CustomThemesModule, type LanguageRowType } from "shared-lib-web";
import { MS_URLS } from "../config.ts";
import { companySignal, supportLangSignal, themesSignal } from "./app-init-signals.ts";
/** true once the theme JSON was requested (one request, also with StrictMode). */
let isThemeRequested = false;
/** The theme name of a company details reply ({...} or { data: {...} }): theme, else tenant, else "default". */
function readThemeName(reply: unknown): string {
  const details = readCompanyDetails(reply);
  return readCompanyThemeName(details);
}
/**
 * The theme JSON of the company theme: the pair saved in localStorage when there is one, else GET sor
 * /content-load?query=theme.<themeName>: its light + dark theme, isDark tells them apart. An error or no content: [] (the library logs it and uses DaisyUI light / dark).
 */
async function loadThemeFile(themeName: string): Promise<void> {
  if (isThemeRequested) {
    return;
  }
  isThemeRequested = true;
  const savedThemes = readThemePair();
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
    const reply = await AppHttp.GetShared(`${MS_URLS.sor}/content-load`, { query: query });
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
    supportLangSignal.value = readLocaleRows(savedDetails);
    const savedThemeName = readThemeName(savedDetails);
    await loadThemeFile(savedThemeName);
    return;
  }
  try {
    const reply = await AppHttp.GetShared(`${MS_URLS.sor}/company-details`);
    companySignal.value = reply as CompanySource;
    supportLangSignal.value = readLocaleRows(reply);
    const themeName = readThemeName(reply);
    await loadThemeFile(themeName);
  } catch {
    companySignal.value = {};
    supportLangSignal.value = null;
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
