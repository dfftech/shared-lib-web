// storage-keys.ts
// The AppStorage key names shared by every app (the same names the apps used in utils/services/app.storage.ts).
// AppStorage adds config.appNameKey as prefix: LANG -> "ORG-LANG".
//
//   import { AppStorage, AUTH_USER, BRANCH_ID } from "shared-lib-web";
//   AppStorage.setData(BRANCH_ID, branchId);
//   const user = AppStorage.getData(AUTH_USER);
//
// Not used by the library (exported names only): SCREEN_ACCESS, SCREEN_ACTION, NAV, TRANS, DIR, OTP_ID,
// REGEN_EXPIRES_AT. Screen access comes from the menu signal (screen-access.ts), never from storage.

/** Default token key: names the token cookie ("<APPNAMEKEY>-TOKEN" / "TOKEN"). The token is never saved in storage. */
export const TOKEN = "TOKEN";
/** Random id of this browser tab (sessionStorage); AppHttp sends it as the x-session-id header. */
export const ACTIVE_SESSION_ID = "ACTIVE_SESSION_ID";
/** Signed-in user saved by startSession(). */
export const AUTH_USER = "AUTH_USER";
/** All claims of the decoded token (window.env AUTH_JWT_TOKEN / regenerated token). */
export const SESSION_INFO = "SESSION_INFO";
/** Not used by the library (a name only; it never reads or writes it). Screen access is screenAccessSignal, worked out from the menu signal and the current page. */
export const SCREEN_ACCESS = "SCREEN_ACCESS";
/** Not used by the library (a name only; it never reads or writes it). A module's screen action lives in the query params (?userId=42&mode=edit). */
export const SCREEN_ACTION = "SCREEN_ACTION";
/** Not used by the library (a name only; it never reads or writes it). The menu comes from config.menuNavigation (a signal) or setMenu(). */
export const NAV = "NAV";
/** "true" when the user ticked "remember me" on the login form (localStorage, kept on log out). */
export const REMEMBER_ME = "REMEMBER_ME";
/** The e-mail kept for the next sign in when "remember me" is ticked (localStorage only, kept on log out). The app removes it when the box is unticked. */
export const REMEMBERED_EMAIL = "REMEMBERED_EMAIL";
/** Not used by the library (a name only; it never reads or writes it). */
export const TRANS = "TRANS";
/** Not used by the library (a name only; it never reads or writes it). */
export const DIR = "DIR";
/** Language the user picked (localStorage, kept on log out). */
export const LANG = "LANG";
/** Theme the user picked (localStorage, kept on log out). */
export const THEME = "THEME";
/**
 * The applied company theme pair { name, light, dark } (localStorage, kept on log out): saved whenever the theme JSON
 * gives a new pair, shown at once on the next load until the fresh JSON arrives.
 */
export const THEME_DATA = "THEME_DATA";
/**
 * The company details { appName, companyName, ..., locales } (localStorage, kept on log out): saved by setCompanyDetails
 * whenever details arrive. A microfrontend reads them with readSavedCompanyDetails() and calls the API only when none are saved.
 */
export const COMPANY_DETAILS = "COMPANY_DETAILS";
/** Which app layout the user picked, for apps that offer a choice (localStorage, kept on log out). */
export const LAYOUT_CHOICE = "LAYOUT_CHOICE";
/** Menu mode the user picked: "sidebar" or "megamenu" (localStorage, kept on log out). */
export const MENU_MODE = "MENU_MODE";
/** "true" when the sidebar is collapsed to the icon rail (localStorage, kept on log out). */
export const SIDEBAR_COLLAPSED = "SIDEBAR_COLLAPSED";
/** Not used by the library (a name only; it never reads or writes it). */
export const OTP_ID = "OTP_ID";
/**
 * The app kind: "admin" for the admin tenant (config.adminTenant, default "core"), else the tenant value
 * (localStorage, kept on log out). Saved by the library; a microfrontend reads it with readSavedAppKind().
 */
export const APP_KIND = "APP_KIND";
/** Selected branch; AppHttp sends it as the x-branch-id header. */
export const BRANCH_ID = "BRANCH_ID";
export const BRANCH_NAME = "BRANCH_NAME";
/** Not used by the library (a name only; it never reads or writes it). */
export const REGEN_EXPIRES_AT = "REGEN_EXPIRES_AT";

/** All key names in one object: StorageKeys.TOKEN, StorageKeys.LANG ... */
export const StorageKeys = {
  TOKEN: TOKEN,
  ACTIVE_SESSION_ID: ACTIVE_SESSION_ID,
  AUTH_USER: AUTH_USER,
  SESSION_INFO: SESSION_INFO,
  SCREEN_ACCESS: SCREEN_ACCESS,
  SCREEN_ACTION: SCREEN_ACTION,
  NAV: NAV,
  REMEMBER_ME: REMEMBER_ME,
  REMEMBERED_EMAIL: REMEMBERED_EMAIL,
  TRANS: TRANS,
  DIR: DIR,
  LANG: LANG,
  THEME: THEME,
  THEME_DATA: THEME_DATA,
  COMPANY_DETAILS: COMPANY_DETAILS,
  LAYOUT_CHOICE: LAYOUT_CHOICE,
  MENU_MODE: MENU_MODE,
  SIDEBAR_COLLAPSED: SIDEBAR_COLLAPSED,
  OTP_ID: OTP_ID,
  APP_KIND: APP_KIND,
  BRANCH_ID: BRANCH_ID,
  BRANCH_NAME: BRANCH_NAME,
  REGEN_EXPIRES_AT: REGEN_EXPIRES_AT,
} as const;

/**
 * The ONLY keys kept in localStorage (preferences; they survive log out and AppStorage.clearData keeps them).
 * Every other key (TOKEN, AUTH_USER, NAV, TRANS, BRANCH_ID ...) lives in sessionStorage.
 */
export const LOCAL_STORAGE_KEYS: string[] = [LANG, THEME, THEME_DATA, COMPANY_DETAILS, APP_KIND, LAYOUT_CHOICE, MENU_MODE, SIDEBAR_COLLAPSED, REMEMBER_ME, REMEMBERED_EMAIL];

/**
 * Window event fired by AppStorage.setData when a localStorage preference is saved (detail = { key }).
 * Every copy of the library on the page listens to it (preference-sync.ts) — useful for microfrontends.
 */
export const PREFERENCE_EVENT = "shared-lib-web:preference";

/**
 * Window event fired by startSession / endSession (detail = { isSignedIn, copyId }). Every OTHER copy of the library
 * on the page applies it (auth-service.ts) — so a sign in inside an auth microfrontend signs the shell in too.
 */
export const SESSION_EVENT = "shared-lib-web:session";

/** AppStorage prefix when config.appNameKey is missing. */
export const DEFAULT_APP_STORAGE_PREFIX = "UI";

/** Start of every window.env name: REACT_APP_ + APPNAMEKEY + _ + KEY -> REACT_APP_ORG_API_BASE_URL. */
export const ENV_NAME_START = "REACT_APP_";
