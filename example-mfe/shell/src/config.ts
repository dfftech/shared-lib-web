// config.ts — the shell config: the same appNameKey, languages and themes as the MFEs + the app shell parts.
// Everything loaded is a signal (session.ts fills them): companySignal (+ supportLangSignal) and themesSignal on start,
// navSignal after sign in (also after a refresh).
import { toKebabCase } from "dff-util";
import { signal } from "@preact/signals-react";
import {
  AppHttp,
  readEnvData,
  toAbsoluteUrl,
  unwrapData,
  type CompanySource,
  type CustomThemesModule,
  type LangSource,
  type LocaleModule,
  type MenuSource,
  type UiConfig,
} from 'shared-lib-web';

/** Key / base name, the same in the shell and every MFE: ORG-THEME, ORG-LANG ... */
export const APP_NAME_KEY = '<ORGNAME>';


/** window.env.REACT_APP_ORG_API_BASE_URL (public/env.js), else "/api" on this site. */
const envBaseUrl = readEnvData(APP_NAME_KEY, "API_BASE_URL");
export const API_BASE_URL = toAbsoluteUrl(envBaseUrl ?? "/api");

/** Base URL + prefix of the services: <API_BASE_URL>/<base-name>-<service>. */
const MS_PREFIX = toKebabCase(APP_NAME_KEY);
/**
 * Full service URLs: window.env REACT_APP_ORG_MS_<NAME>_URL (public/env.js), else API_BASE_URL/<base-name>-<service>,
 * so MS_URLS.sor + "/company-details" -> https://<site>/api/org-sor/company-details.
 * From sor: company details (/company-details), languages (/support-languages), locales (/locale-lang) and themes (/theme-data), branches. From util: the menu (/authorization/<persona>).
 */
export const MS_URLS = {
  api: readEnvData(APP_NAME_KEY, 'MS_API_URL') || API_BASE_URL + '/' + MS_PREFIX + '-api',
  events: readEnvData(APP_NAME_KEY, 'MS_EVENTS_URL') || API_BASE_URL + '/' + MS_PREFIX + '-events',
  main: readEnvData(APP_NAME_KEY, 'MS_MAIN_URL') || API_BASE_URL + '/' + MS_PREFIX + '-main',
  reports: readEnvData(APP_NAME_KEY, 'MS_REPORTS_URL') || API_BASE_URL + '/' + MS_PREFIX + '-reports',
  sor: readEnvData(APP_NAME_KEY, 'MS_SOR_URL') || API_BASE_URL + '/' + MS_PREFIX + '-sor',
  tms: readEnvData(APP_NAME_KEY, 'MS_TMS_URL') || API_BASE_URL + '/' + MS_PREFIX + '-tms',
  util: readEnvData(APP_NAME_KEY, 'MS_UTIL_URL') || API_BASE_URL + '/' + MS_PREFIX + '-util',
};


/** The menu of the signed-in user (backend reply): null = menu skeleton. */
export const navSignal = signal<MenuSource | null>(null);

/** The supported languages: the "locales" of the company details (set by session.ts, no separate call); null until then. */
export const supportLangSignal = signal<LangSource | null>(null);

/** The theme JSON (sor /theme-data?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);

/** The company details (backend reply: appName, companyName, faviconUrl, logoUrl, logoDarkUrl): null until it arrives. */
export const companySignal = signal<CompanySource | null>(null);

/**
 * Loads the texts of ONE language: sor /locale-lang?lang=<code> -> { data: { ui: {...}, nav: {...} } } -> the groups.
 * Passed as `locale: loadLocaleLangCode` in the config; shared-lib-web calls it for the language it needs and caches it.
 */
async function loadLocaleLangCode(languageCode: string): Promise<LocaleModule> {
  const reply = await AppHttp.GetShared(`${MS_URLS.sor}/locale-lang`, { lang: languageCode });
  return unwrapData(reply) as LocaleModule;
}

export const shellConfig: UiConfig = {
  appNameKey: APP_NAME_KEY,
  // The texts of one language, loaded (and cached) by shared-lib-web when it needs that language.
  locale: loadLocaleLangCode,
    // The brand comes from the company details (sor /company-details), not from this config:
  // appName (label + tab title), logoUrl / logoDarkUrl, faviconUrl; companyName is the logo alt text.
  companyDetails: companySignal,
  // The supported languages: the "locales" of the company details (set by session.ts, no separate call).
  supportLanguages: supportLangSignal,
  // Theme JSON as a signal (sor /theme-data?query=theme.<company theme>): the light + dark theme of the company theme
  // (company details "theme", for example "org"), picked by isDark. No company theme / not found: DaisyUI light / dark.
  theme: themesSignal,
  // Home with a token (logo link, the page of a bare "/"); without a token the auth MFE (/auth?page=login), see session.ts.
  homePath: '/dashboard',
  // The shell owns the header (settings dialog for language / theme, user menu) and the side menu.
  // <SharedWebUiProvider type="shell">: pages are real paths — /settings, /forms, /profile (not ?page=settings).
  // showLayoutChoice: the settings dialog also offers App layout / Aside layout (shell.tsx renders AppLayout or AsideLayout).
  layout: {
    defaultLayout: 'aside',
    menuMode: 'sidebar',
    isSidebarCollapsible: true,
    headerSettings: 'menu',
    toastPosition: 'top-end',
    showLayoutChoice: true,
  },
  http: {
    baseUrl: API_BASE_URL,
    logoutUrl: '/',
    regenerateUrl: `${MS_URLS.sor}/jwt-regenerate`,     // JwtValid false -> new token (sor reads the cookie, sets the new one); error -> log out
    signoutUrl: `${MS_URLS.sor}/auth-signout`,           // endSession POSTs here first: the server expires the HttpOnly token cookie
    // OtpModal: send { userid } / verify { otp, oid, uid }; "Resend code" after resendSeconds.
    otp: { sendUrl: `${MS_URLS.sor}/otp-send`, verifyUrl: `${MS_URLS.sor}/otp-verify`, resendSeconds: 180 },
    // AppHttp.Load(id) GETs `${loadUrl}/${id}` (the option lists).
    loadUrl: `${MS_URLS.sor}/load`,
  },
  // The menu of the signed-in user as a signal (util /authorization/<persona>?roles=<roles>).
  menuNavigation: navSignal,
};
