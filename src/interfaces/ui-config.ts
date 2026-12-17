// ui-config.ts
// The strongly typed contract between an app and the UI shell.
// An app only writes ONE object of type UiConfig (in its config.ts),
// its locale JSON files and its pages. Everything else lives in this package.

import type { LangDirType } from "dff-util";
import type { IconName } from "../types/type.icon.ts";
import type { LanguageRowType } from "./app-types.ts";

/** A DaisyUI theme colour that a colour role can use. */
export type ThemeColor = "primary" | "secondary" | "accent" | "base" | "neutral" | "success" | "error" | "warning" | "info";
/**
 * The colour of the three roles of the library components. Every field is optional:
 *   action    buttons, links and clickable icons (default "secondary")
 *   selected  the selected menu entry and the chosen settings option (default "accent")
 *   heading   page titles, dialog titles and section headings (default "primary")
 */
export interface ColorConfig {
  action?: ThemeColor;
  selected?: ThemeColor;
  heading?: ThemeColor;
}
/** Text direction. "ltr" = left to right, "rtl" = right to left. Same type as dff-util. */
export type Direction = LangDirType;

/** A data-theme name: "light" / "dark" (DaisyUI) or the custom pair, for example "org-light" / "org-dark". */
export type Theme = string;
/** What the user picks (settings, ThemeSwitcher) and what is saved as THEME: the light or the dark theme. */
export type ThemeMode = "light" | "dark";
/**
 * One theme of the theme JSON (config.theme):
 *   { "name": "org-light", "isDark": false, "variables": { "color-primary": "oklch(55.8% 0.154 249.1)" } }
 * The JSON holds a light and a dark theme per company theme; isDark tells them apart, so both may even share one
 * name ("org"). The library writes them as [data-theme="org-light"] and [data-theme="org-dark"].
 */
export interface CustomTheme {
  /** The company theme name ("org"), or with a suffix ("org-light" / "org-dark"): lowercase letters, digits and "-". */
  name: Theme;
  /** true for the dark theme of the pair (color-scheme: dark, dark logo, dark markdown editor). Default false. */
  isDark?: boolean;
  /**
   * DaisyUI theme variables, with or without "--" (the same names as in a DaisyUI theme):
   * color-base-100/200/300, color-base-content, color-primary, color-primary-content, color-secondary(-content),
   * color-accent(-content), color-neutral(-content), color-info/success/warning/error(-content),
   * radius-selector, radius-field, radius-box, size-selector, size-field, border, depth, noise.
   */
  variables: Record<string, string>;
}
/** Texts per language code for a locale signal: { "en-US": {...}, "fr-FR": {...} }; null = no texts. */
export type LocaleBundle = Record<string, LocaleMessages | null>;

/** One entry of a CustomThemeMap: "name" may be left out (the key is the name). */
export type CustomThemeEntry = Omit<CustomTheme, "name"> & { name?: Theme };
/** The themes as an object keyed by theme name: { "org-dark": {...}, "org-light": {...} }. */
export type CustomThemeMap = Record<Theme, CustomThemeEntry>;
/** The theme JSON: a list [{ name, isDark, variables }, ...] (or an object keyed by theme name). */
export type CustomThemes = CustomTheme[] | CustomThemeMap;
/** What a theme loader may return: the themes, or a JSON module with a default export. */
export type CustomThemesModule = CustomThemes | { default: CustomThemes };
/**
 * Loads the theme JSON of the company theme (for example sor /theme-data?query=theme.org):
 *   async function loadTheme(): Promise<CustomThemesModule> { const reply = await AppHttp.GetShared(url, { query: "theme.org" }); return unwrapData(reply) as CustomThemesModule; }
 */
export type ThemesLoader = () => Promise<CustomThemesModule>;
/**
 * Company / brand details from the backend (config.companyDetails or setCompanyDetails), the reply is
 *   { "data": { "appName": "...", "companyName": "...", "logoUrl": "...", "tenant": "local", "locales": [ ... ] }, "meta": { ... } }
 * (the object itself or inside "data"). The "locales" are the supported languages, rows like
 * { "id": "en-US", "lang": "en", "country": "US", "name": "English", "dir": "ltr", "locale": "English", "active": true }.
 * Every field is optional; a missing appName shows appNameKey, a missing logo shows no logo.
 */
export interface CompanyDetails {
  /** App label in the header, sidebar and login, and the browser tab title. */
  appName?: string;
  /** Company / brand name: alt text of the logo; read it with companyDetailsSignal (for example in a footer). */
  companyName?: string;
  /** Browser tab icon: written to <link rel="icon">. */
  faviconUrl?: string;
  /** Logo image URL (light themes; also dark themes without logoDarkUrl). */
  logoUrl?: string;
  /** Logo image URL on dark themes. Default: logoUrl. */
  logoDarkUrl?: string;
  /**
   * Company theme name ("org"): its light and dark theme are taken from the theme JSON (config.theme) by isDark.
   * Not set: tenant, else "default" (readCompanyThemeName). Not found in the JSON: the DaisyUI "light" and "dark".
   */
  theme?: string;
  /** Tenant name: the theme name when "theme" is not set. */
  tenant?: string;
  /** The supported languages (rows like { code, name } or only the codes): shown in the language switchers. */
  locales?: Array<LanguageRowType | string>;
}

/** What a company details reply may be: the details, or { data: details }; null = not here yet. */
export type CompanySource = CompanyDetails | { data: CompanyDetails } | null;

/**
 * Translations for one language.
 * Values are text or nested groups: { "nav": { "home": "Home" } } is read with t("nav.home").
 */
export interface LocaleMessages {
  [key: string]: string | LocaleMessages;
}

/** What a locale loader may return: the messages, or a JSON module with a default export. */
export type LocaleModule = LocaleMessages | { default: LocaleMessages };

/**
 * Loads one locale JSON file lazily.
 * Example in config.ts:  function loadEnglish(): Promise<LocaleModule> { return import("./locales/en.json"); }
 */
export type LocaleLoader = () => Promise<LocaleModule>;

/**
 * Loads the locale JSON file of any language code. Used when the languages come from the backend.
 * Example in config.ts:  function loadLocale(code: string): Promise<LocaleModule> { return import(`./locales/${code}.json`); }
 */
export type LocaleCodeLoader = (languageCode: string) => Promise<LocaleModule>;

/** One language offered in the language switcher. */
export interface LanguageOption {
  /** Language code, for example "en-US", "fr-FR", "ar-SA". Used for <html lang> and the locale file name. */
  code: string;
  /** Name shown in the switcher, in that language (for example "Français"). */
  label: string;
  /** Optional flag or short text shown before the label. */
  flag?: string;
  /** Force a direction. When missing, ar, he, fa and ur are "rtl" and every other code is "ltr". */
  direction?: Direction;
  /** Loads the locale JSON file for this language. Default: config.locale(code). */
  load?: LocaleLoader;
}

/** What the current user may do on a screen. Missing values count as true. */
export interface ScreenPermissions {
  read?: boolean;
  create?: boolean;
  update?: boolean;
  delete?: boolean;
}

/** One entry in the navigation (sidebar and mega menu). */
export interface NavItem {
  /** Unique id. */
  id: string;
  /** Translation key (or plain text) of the visible label, for example "nav.users". */
  labelKey: string;
  /** Label per language from the backend, for example { en: "Users", fr: "Utilisateurs" }. Wins over labelKey. */
  labelLang?: Record<string, string>;
  /** Translation key of a short description, shown in the mega menu. */
  descriptionKey?: string;
  /** Route path, for example "/users". Leave empty for a group that only has children. */
  path?: string;
  /** lucide-react icon name shown with TypeIcon, for example "Users". */
  icon?: IconName;
  /** Permissions for this screen. read: false hides the item and blocks the page (check screenAccessSignal.value.read). */
  permissions?: ScreenPermissions;
  /** Child items shown as a sub menu (sidebar) or a column (mega menu). */
  children?: NavItem[];
}

/**
 * How the main navigation is shown.
 * - "sidebar": left drawer (collapses to an icon rail on desktop)
 * - "megamenu": top bar with full-width mega menu panels (drawer on small screens)
 */
export type NavigationMode = "sidebar" | "megamenu";

/** A field of the user details card in the settings dialog. */
export type UserDetailField = "name" | "mobile" | "role" | "email";
/** Layout settings. */
export interface LayoutConfig {
  /** Layout used when no valid LAYOUT_CHOICE preference is saved. Default "aside". */
  defaultLayout?: "app" | "aside";
  /** Menu mode at start: "sidebar" or "megamenu". Default "sidebar". The user's pick is saved as MENU_MODE. */
  menuMode?: NavigationMode;
  /** Show the menu (sidebar / mega menu bar) at start. Change it at runtime with setMenuVisible(). Default true. */
  showMenu?: boolean;
  /** Allow collapsing the sidebar to an icon rail on desktop. Default true. */
  isSidebarCollapsible?: boolean;
  /** "inline": language and theme switchers in the header. "menu": one settings button that opens them. Default "inline". */
  headerSettings?: "inline" | "menu";
  /**
   * Show the layout choice (App layout / Aside layout) in the settings dialog — for apps that render AppLayout or
   * AsideLayout from layoutChoiceSignal (a shell). Saved as LAYOUT_CHOICE. Default true.
   */
  showLayoutChoice?: boolean;
  /** Show the user details card (name, mobile number, role, email) at the top of the settings dialog. Needs a signed-in user. Default true. */
  showUserDetails?: boolean;
  /** Which fields the user details card shows, in this order. Default all: ["name", "mobile", "role", "email"]. */
  userDetailFields?: UserDetailField[];
  /** Where toasts appear. Default "top-end". */
  toastPosition?: ToastPosition;
  /** Show a "scroll to top" button on long pages. Default true. */
  showScrollToTop?: boolean;
  /** Query parameter that holds the current page (menu href without the leading slash): ?page=profiles. Default "page". */
  pageParam?: string;
  /**
   * Where the current page lives in the address:
   *   "query"            http://host/?page=profiles   (default for type "spa")
   *   "path"             http://host/profiles         (default for type "shell"; the server must answer every path
   *                                                    with index.html)
   */
  pageMode?: PageMode;
}

/**
 * What the app is, passed as <SharedWebUiProvider type="...">:
 *   "spa"    a normal single app (default): layouts, menu, login, ?page=... pages
 *   "shell"  the root app that hosts microfrontends: like "spa", but pages are paths by default (/settings)
 *   "mfe"    a microfrontend inside a shell: page layouts only. The shell owns the menu, branches, logos and app name,
 *            so menuNavigation / branches are not used, and homePath and
 *            branchLabel are not used.
 */
export type AppType = "spa" | "shell" | "mfe";

/** Anything with a reactive value: a @preact/signals signal or computed (read only). */
export interface ValueSignal<TValue = unknown> {
  readonly value: TValue;
  peek(): TValue;
  subscribe(listener: (value: TValue) => void): () => void;
}

/**
 * A backend value of the config: a signal you fill yourself. null = not here yet (menu: skeleton, branches: no switcher),
 * then the reply; every new value is applied at once. Replies may be { data: [...], meta } or the list.
 */
export type ConfigSignal = ValueSignal<unknown>;

/** "query" = ?page=profiles, "path" = /profiles. */
export type PageMode = "query" | "path";

/** Toast corner / edge. "end" is right in LTR and left in RTL. */
export type ToastPosition = "top-start" | "top-center" | "top-end" | "bottom-start" | "bottom-center" | "bottom-end";

/**
 * The one-time code (OTP) services used by OtpModal / openOtpModal. URLs or paths (a path gets the base URL):
 *   http: { otp: { sendUrl: `${MS_URLS.sor}/otp-send`, verifyUrl: `${MS_URLS.sor}/otp-verify`, resendSeconds: 180 } }
 */
export interface OtpConfig {
  /** POST { userid } -> { data: { message, oid, uid } } (or the object itself). */
  sendUrl: string;
  /** POST { otp, oid, uid } -> { data: { message, oid, uid } } (or the object itself). */
  verifyUrl: string;
  /** Seconds before "Resend code" works again. Default 180. */
  resendSeconds?: number;
  /** Number of characters of the code. Default 6. */
  length?: number;
}

/** Backend settings used by AppHttp and the session. */
export interface HttpConfig {
  /** API base URL, for example "https://api.example.com/api" or "/api". window.env API_BASE_URL wins when set. */
  baseUrl?: string;
  /** Where the browser goes after endSession() (log out), for example "/login" or "https://sso.example.com/logout". */
  logoutUrl?: string;
  /**
   * URL (or path, added to the base URL) that endSession() POSTs to before the session is cleared, so the server can
   * expire an HttpOnly token cookie (JavaScript can not remove it). Sent with the token and cookies, keepalive, errors
   * ignored. For example `${MS_URLS.sor}/auth-signout`. Not set: no request.
   */
  signoutUrl?: string;
  /** AppStorage key of the access token. Default "TOKEN". */
  tokenKey?: string;
  /**
   * Cookie with the access token, read by readJwtToken (sent as Authorization: Bearer) only when AUTH_USER or
   * SESSION_INFO is saved; it wins over the AppStorage token.
   * Default: "<APPNAMEKEY>-<tokenKey>", then "<tokenKey>". An HttpOnly cookie can not be read (it is still sent).
   */
  tokenCookie?: string;
  /**
   * Cookie mode of every request (fetch credentials; also set as dff-util Http.CREDENTIALS): "include" (default,
   * cookies also go to another origin), "same-origin" or "omit". CloudUpload never sends cookies.
   */
  credentials?: RequestCredentials;
  /** Extra headers sent with every request. */
  headers?: Record<string, string>;
  /** URL (or path, added to the base URL) of the options loader used by AppHttp.Load(id) — the id is added: `${loadUrl}/${id}`. Default: "/load". */
  loadUrl?: string;
  /** Show the top progress bar during requests. Default true. */
  showProgress?: boolean;
  /**
   * URL (or path) of the JWT regenerate service (GET, answers { token } or { data: { token } }), for example
   * `${MS_URLS.sor}/jwt-regenerate`. Before a request, when JwtValid(token) is false, AppHttp gets a new token
   * (saved in sessionStorage); an error logs out (endSession -> logoutUrl). Not set: no regeneration.
   */
  regenerateUrl?: string;
  /** One-time code services of OtpModal (send / verify). Not set: openOtpModal shows an error toast. */
  otp?: OtpConfig;
}

/** The whole configuration of an app. */
export interface UiConfig {
  /**
   * Key (base name) of the app — the apps' ENV_BASE_NAME / APP_ID, for example "ORG".
   *   - AppStorage keys:  ORG-TOKEN, ORG-LANG, ORG-THEME ...
   *   - window.env names: REACT_APP_ORG_API_BASE_URL (AppStorage.envData("API_BASE_URL"))
   */
  appNameKey: string;
  /**
   * REQUIRED. The company details as a SIGNAL the app fills ({ appName, companyName, faviconUrl, logoUrl, logoDarkUrl, theme }):
   * null = not here yet (no app name and no logo meanwhile), then the reply; every new value is shown at once.
   * The app name, the logos and the tab title / icon come only from here. On an error set {} (then appNameKey is the label).
   * Type "mfe": usually the same signal as the shell fills (the shell owns the brand). By hand: setCompanyDetails(reply).
   */
  companyDetails: ConfigSignal;
  /**
   * Tenant (company details "tenant") that is the admin app. The app kind is "admin" for it and the tenant value for every
   * other tenant (readAppKind). Default "core".
   */
  adminTenant?: string;
  /**
   * Hide the app name next to the logo in the header, sidebar and login (logo only). Default false (the name shows).
   */
  isAppNameHidden?: boolean;
  /**
   * The supported languages as a SIGNAL the app fills (backend list): null = not here yet, then the reply.
   * Without it there is no language list (the default language stays). By hand: setLanguages(reply).
   */
  supportLanguages?: ConfigSignal;
  /**
   * The branches of the signed-in user as a SIGNAL the app fills: null = no switcher, then the reply.
   * Fill it after sign in, BEFORE menuNavigation, so the menu request already sends x-branch-id.
   * Not used for type "mfe". By hand: setBranches(reply).
   */
  branches?: ConfigSignal;
  /**
   * The menu of the signed-in user as a SIGNAL the app fills: null = menu skeleton, then the reply ({ data: [...] } or the list);
   * [] shows an empty menu (use it on an error). Not used for type "mfe". By hand: setMenuLoading() -> setMenu(reply, options?).
   */
  menuNavigation?: ConfigSignal;
  /**
   * The texts of a language: a function locale(code) (lazy JSON / API), or a SIGNAL with a LocaleBundle
   * ({ "en-US": {...} }) that the app fills — the library adds the codes it needs to requestedLocalesSignal and
   * waits; fillLocaleBundle(signal, loader) does the filling.
   */
  locale?: LocaleCodeLoader | ValueSignal<LocaleBundle | null>;
  /**
   * Language code used on the first visit (nothing saved; a backend isDefault language still wins).
   * Optional: without it the browser / system language (navigator.languages matched to the list,
   * "fr-CA" -> "fr-FR"), else "en-US". Keys missing in a language are shown in defaultLanguage (else "en-US").
   */
  defaultLanguage?: string;
  /**
   * The theme JSON (light + dark theme of the company theme, see CompanyDetails.theme), like locale: a function
   * called once when the provider mounts, or a SIGNAL with the themes (null = not here yet; a new value replaces them).
   * An error, or a company theme without both a light and a dark entry, is logged and the DaisyUI light / dark are used.
   */
  theme?: ThemesLoader | ValueSignal<CustomThemesModule | null>;
  /** Colours of the actions (buttons, links, icons), the selected menu entry and the headings. Default: secondary / accent / primary. */
  colors?: ColorConfig;
  /** Layout settings. */
  layout?: LayoutConfig;
  /** Home page: shown when ?page is missing, used by the logo. Default "/". */
  homePath?: string;
  /** Backend settings for AppHttp and the session. */
  http?: HttpConfig;
  /**
   * Title of the branch switcher (header dropdown and settings dialog): a translation key or a text, shown with t().
   * Default "ui.branch" ("Branch").
   */
  branchLabel?: string;
}
