// config.ts — the config of this MFE (each MFE has its own copy; keep the common parts the same in every project).
// Same appNameKey ("ORG") in the shell and every MFE, so they all read the same localStorage keys:
//   ORG-THEME  light or dark (user pick)       ORG-LANG  the language     ORG-LAYOUT_CHOICE  the shell layout
// <SharedWebUiProvider type="mfe" config={config}> applies the saved theme and language on mount.
// No menu, no branches, no logos, no appName (type "mfe": the shell owns them); the MFE has page layouts only.
// Everything loaded is a signal, like in the shell: locale: loadLocaleLangCode, theme: themesSignal,
// companyDetails: companySignal — filled by app-init/app-init.service.ts (startConfigData(), started by mfe-page.tsx).

import { toKebabCase } from "dff-util";
import { AppHttp, readEnvData, toAbsoluteUrl, unwrapData, type LocaleModule, type UiConfig } from 'shared-lib-web';
import { companySignal, supportLangSignal, themesSignal } from './app-init/app-init-signals.ts';

/** Key / base name, the same in the shell and every MFE: ORG-THEME, ORG-LANG ... */
export const APP_NAME_KEY = '<ORGNAME>';


/**
 * window.env.REACT_APP_ORG_API_BASE_URL, else "/api" on the page's site. Inside the shell: the shell's env.js (the
 * shell's backend); alone (npm run dev): this MFE's public/env.js.
 */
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
  // The company details: only its "theme" matters here (the light / dark pair; the shell shows the brand).
  companyDetails: companySignal,
  // The supported languages: the "locales" of the company details (set by app-init.service.ts, no separate call).
  supportLanguages: supportLangSignal,
  // The MFEs have no app header: no settings button, no menu.
  // pageMode "path" like the shell: openPage("/profiles") / PageLink here change the path (/profiles), so single-spa
  // in the shell mounts that MFE (without it an MFE would write ?page=profiles).
  layout: { showMenu: false, showScrollToTop: true, toastPosition: "top-end", pageMode: "path" },
  http: {
    baseUrl: API_BASE_URL,
    regenerateUrl: `${MS_URLS.sor}/jwt-regenerate`,     // JwtValid false -> new token (sor reads the cookie, sets the new one); error -> log out
    signoutUrl: `${MS_URLS.sor}/auth-signout`,           // endSession POSTs here first: the server expires the HttpOnly token cookie
    // OtpModal: send { userid } / verify { otp, oid, uid }; "Resend code" after resendSeconds.
    otp: { sendUrl: `${MS_URLS.sor}/otp-send`, verifyUrl: `${MS_URLS.sor}/otp-verify`, resendSeconds: 180 },
    // AppHttp.Load(id) GETs `${loadUrl}/${id}` (the option lists).
    loadUrl: `${MS_URLS.sor}/load`,
  },
};
