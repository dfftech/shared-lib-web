// config.ts
// The static shell setup: app key, service URLs (MS_URLS), default language + locale loader, themes, layout, http (app name and logos: company details).
// No router: the current page is the ?page query parameter (see app.tsx).
// Backend data as signals (app-init/app-init-signals.ts, filled by app-init/app-init.service.ts):
//   companyDetails   = companySignal        (on start: app name, company name, favicon, logo)
//   branches         = branchSignal  (after sign in)
//   menuNavigation   = navSignal     (after sign in, after the branches)

import { toKebabCase } from "dff-util";
import { AppHttp, readEnvData, toAbsoluteUrl, unwrapData, type LocaleModule, type UiConfig } from "shared-lib-web";
import {
  branchSignal,
  companySignal,
  supportLangSignal,
  navSignal,
  themesSignal,
} from './app-init/app-init-signals.ts';

/** Key / base name (ENV_BASE_NAME): AppStorage keys ORG-TOKEN, ORG-LANG ...; window.env REACT_APP_ORG_... */
const APP_NAME_KEY = 'ORGNAME';


/** window.env.REACT_APP_ORG_API_BASE_URL (public/env.js), else "/api" on this site. */
const envBaseUrl = readEnvData(APP_NAME_KEY, "API_BASE_URL");
const API_BASE_URL = toAbsoluteUrl(envBaseUrl ?? "/api");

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

/**
 * Loads the texts of ONE language: sor /locale-lang?lang=<code> -> { data: { ui: {...}, nav: {...} } } -> the groups.
 * Passed as `locale: loadLocaleLangCode` in the config; shared-lib-web calls it for the language it needs and caches it.
 */
async function loadLocaleLangCode(languageCode: string): Promise<LocaleModule> {
  const reply = await AppHttp.GetShared(`${MS_URLS.sor}/locale-lang`, { lang: languageCode });
  return unwrapData(reply) as LocaleModule;
}

export const config: UiConfig = {
  appNameKey: APP_NAME_KEY,
  // No defaultLanguage: the first visit uses the browser / system language (when listed), else en-US.
  // The texts of one language, loaded (and cached) by shared-lib-web when it needs that language.
  locale: loadLocaleLangCode,
  // Theme JSON as a signal (sor /theme-data?query=theme.<company theme>): the light + dark theme of the company theme
  // (company details "theme", for example "org"), picked by isDark. No company theme / not found: DaisyUI light / dark.
  theme: themesSignal,
  homePath: "/",
  layout: { menuMode: "sidebar", isSidebarCollapsible: true, headerSettings: "menu", showLayoutChoice: false, toastPosition: "top-end" },
  // AppHttp: every request gets Authorization, x-session-id and x-branch-id. Use the URLs from MS_URLS above.
  // After log out the browser goes to logoutUrl (here: the app start page, which shows the login).
  http: {
    baseUrl: API_BASE_URL,
    logoutUrl: "/",
    regenerateUrl: `${MS_URLS.sor}/jwt-regenerate`,     // JwtValid false -> new token (sor reads the cookie, sets the new one); error -> log out
    signoutUrl: `${MS_URLS.sor}/auth-signout`,           // endSession POSTs here first: the server expires the HttpOnly token cookie
    // OtpModal: send { userid } / verify { otp, oid, uid }; "Resend code" after resendSeconds.
    otp: { sendUrl: `${MS_URLS.sor}/otp-send`, verifyUrl: `${MS_URLS.sor}/otp-verify`, resendSeconds: 180 },
    // AppHttp.Load(id) GETs `${loadUrl}/${id}` (the option lists).
    loadUrl: `${MS_URLS.sor}/load`,
  },
    // The brand comes from the company details (sor /company-details), not from this config:
  // appName (label + tab title), logoUrl / logoDarkUrl, faviconUrl; companyName is the logo alt text.
  companyDetails: companySignal,
  // The supported languages: the "locales" of the company details (set by app-init.service.ts, no separate call).
  supportLanguages: supportLangSignal,
  branches: branchSignal,
  menuNavigation: navSignal,
  // Title of the branch switcher (header dropdown and settings dialog): t("branch.title").
  branchLabel: "branch.title",
};
