// config.ts — the shell config: the same appNameKey, languages and themes as the MFEs + the app shell parts.
// Everything loaded is a signal (session.ts fills them): localeSignal, themesSignal and companySignal on start,
// navSignal after sign in (also after a refresh).
import { toKebabCase } from "dff-util";
import { signal } from "@preact/signals-react";
import {
  readEnvData,
  toAbsoluteUrl,
  type CompanySource,
  type CustomThemesModule,
  type LocaleBundle,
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
 * From sor: company details, locales and themes (/content-load), branches. From util: the menu (/authorization/<persona>).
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

/** The texts per language ({ "en-US": {...} }): the library asks for codes, session.ts loads them. */
export const localeSignal = signal<LocaleBundle | null>(null);

/** The theme JSON (sor /content-load?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);

/** The company details (backend reply: appName, companyName, faviconUrl, logoUrl, logoDarkUrl): null until it arrives. */
export const companySignal = signal<CompanySource | null>(null);

export const shellConfig: UiConfig = {
  appNameKey: APP_NAME_KEY,
  // The texts as a signal: { "en-US": {...}, ... }; the library asks for languages, the app loads them.
  locale: localeSignal,
    // The brand comes from the company details (sor /company-details), not from this config:
  // appName (label + tab title), logoUrl / logoDarkUrl, faviconUrl; companyName is the logo alt text.
  companyDetails: companySignal,
  // Theme JSON as a signal (sor /content-load?query=theme.<company theme>): the light + dark theme of the company theme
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
