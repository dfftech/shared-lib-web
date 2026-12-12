// signals.ts
// All global UI state of the shell, kept in @preact/signals-react signals.
//
//   localeSignal       current language code       ("en")
//   themeModeSignal    light or dark               ("light"); themeSignal = its data-theme ("org-light" / "light")
//   directionSignal    "ltr" or "rtl" (computed from localeSignal and the config)
//   translationSignal  loaded messages of the current language
//
// Read a value with  signalName.value.
// Change values only through changeLanguage() and changeTheme(),
// so that <html>, localStorage and translations stay in sync.

import { computed, signal } from "@preact/signals-react";
import { ConstValue } from "dff-util";
import { toPagePath } from "../query/page-path.ts";
import { resolveDirection } from "../i18n/direction.ts";
import type {
  AppType,
  CompanyDetails,
  Direction,
  LanguageOption,
  LocaleMessages,
  NavItem,
  NavigationMode,
  Theme,
  ThemeMode,
  UiConfig,
} from "../interfaces/ui-config.ts";
import type { ToastItem } from "../interfaces/toast.ts";

/** The config given to <SharedWebUiProvider>. null until the provider renders. */
export const uiConfigSignal = signal<UiConfig | null>(null);

/** What the app is: <SharedWebUiProvider type="spa" | "shell" | "mfe"> (default "spa"). */
export const appTypeSignal = signal<AppType>("spa");

/** Current language code. */
export const localeSignal = signal<string>(ConstValue.EMPTY);

/** Light or dark, picked by the user (saved as THEME). Change it with changeTheme("dark"). */
export const themeModeSignal = signal<ThemeMode>("light");
/** The data-theme names of the light and the dark theme: the company pair ("org-light" / "org-dark") or DaisyUI. */
export interface ThemePairNames {
  light: Theme;
  dark: Theme;
}
/** The DaisyUI themes, used when there is no company theme. */
export const DAISYUI_THEME_PAIR: ThemePairNames = { light: "light", dark: "dark" };
/** The active light / dark data-theme names (set from the company theme + config.theme). */
export const themePairSignal = signal<ThemePairNames>(DAISYUI_THEME_PAIR);
function readTheme(): Theme {
  const pair = themePairSignal.value;
  const mode = themeModeSignal.value;
  return mode === "dark" ? pair.dark : pair.light;
}
/** The data-theme on <html>: the light or dark name of the active pair ("org-dark", or "dark"). */
export const themeSignal = computed(readTheme);

/** The company details (config.companyDetails or setCompanyDetails); null = not here yet (no app name and no logo meanwhile). */
export const companyDetailsSignal = signal<CompanyDetails | null>(null);

/** Messages of the current language. */
export const translationSignal = signal<LocaleMessages>({});

/** Messages of the fallback language, used when a key is missing. */
export const fallbackTranslationSignal = signal<LocaleMessages>({});

/** true once the first locale file has been loaded. */
export const isTranslationReadySignal = signal<boolean>(false);

/** true when the sidebar drawer is open on small screens. */
export const isSidebarOpenSignal = signal<boolean>(false);

/** true when the desktop sidebar is collapsed to an icon rail. */
export const isSidebarCollapsedSignal = signal<boolean>(false);

/** true when the menu (sidebar / mega menu bar) is shown. Change it any time with setMenuVisible(). */
export const isMenuVisibleSignal = signal<boolean>(true);

/** Current navigation items (from the config, or from setNavigation()). */
export const navigationSignal = signal<NavItem[]>([]);

/** true while the app loads its menus (the sidebar shows a skeleton). */
export const navigationLoadingSignal = signal<boolean>(false);

/** "sidebar" or "megamenu". */
export const navigationModeSignal = signal<NavigationMode>("sidebar");

/** The query parameters of the address bar ({ page: "/profiles", id: "42" }). Kept in sync by query-param.ts. */
export const queryParamsSignal = signal<Record<string, string>>({});

/** The path of the address bar ("/profiles"). Kept in sync by query-param.ts (used by layout.pageMode "path"). */
export const pathnameSignal = signal<string>("/");

/** Default name of the query parameter that holds the current page. */
export const DEFAULT_PAGE_PARAM = "page";

/** Default home page (used when ?page is missing). */
export const DEFAULT_HOME_PAGE = "/";

/** "/profiles/" -> "/profiles"; "/" or "" -> "" (= the home page). */
export function toPageFromPath(pathname: string): string {
  let end = pathname.length;
  while (end > 0 && pathname.charAt(end - 1) === ConstValue.SLASH) {
    end = end - 1;
  }
  return pathname.slice(0, end);
}

/** true when pages live in the path: layout.pageMode "path", or no pageMode and the app type "shell". */
export function readIsPathPageMode(config: UiConfig | null): boolean {
  const pageMode = config?.layout?.pageMode;
  if (pageMode) {
    return pageMode === "path";
  }
  return appTypeSignal.value === "shell";
}

/** config.homePath (not used by an "mfe": the shell owns the home page), else "/". */
function readHomePage(config: UiConfig | null): string {
  const isMfe = appTypeSignal.value === "mfe";
  if (isMfe) {
    return DEFAULT_HOME_PAGE;
  }
  return config?.homePath ?? DEFAULT_HOME_PAGE;
}

function readCurrentPage(): string {
  const config = uiConfigSignal.value;
  const homePage = readHomePage(config);
  const isPathMode = readIsPathPageMode(config);
  if (isPathMode) {
    const pathname = pathnameSignal.value;
    const pathPage = toPageFromPath(pathname);
    return pathPage || homePage;
  }
  const pageParam = config?.layout?.pageParam ?? DEFAULT_PAGE_PARAM;
  const queryParams = queryParamsSignal.value;
  const pageValue = queryParams[pageParam] ?? ConstValue.EMPTY;
  const page = toPagePath(pageValue);
  return page || homePage;
}

/**
 * The current page as a menu href, from ?page=profiles (layout.pageMode "query", default) or /profiles ("path").
 * No page in the address -> config.homePath.
 */
export const currentPageSignal = computed(readCurrentPage);

/** id of the open mega menu group, or "" when closed. */
export const openMegaMenuIdSignal = signal<string>(ConstValue.EMPTY);

/** Open group flyout of the collapsed sidebar rail: group id and top position in px. */
/** Tooltip next to the collapsed rail (rail-tooltip.tsx): label text and the middle of the hovered icon. */
export const railTooltipSignal = signal<{ text: string; top: number }>({ text: ConstValue.EMPTY, top: 0 });
export const railFlyoutSignal = signal<{ groupId: string; top: number }>({ groupId: ConstValue.EMPTY, top: 0 });

/** true while a request runs (thin progress bar at the top). */
export const progressSignal = signal<boolean>(false);

/** true when the page is scrolled down (shows the scroll-to-top button). */
export const isScrolledSignal = signal<boolean>(false);

/** true when the settings dialog (header settings "menu" mode) is open. */
export const isSettingsOpenSignal = signal<boolean>(false);

/** Visible toast messages. */
export const toastsSignal = signal<ToastItem[]>([]);

/** Languages offered by the switchers: config.languages, or the backend list (lang prop / setLanguages). */
export const languagesSignal = signal<LanguageOption[]>([]);

function readDirection(): Direction {
  const languageCode = localeSignal.value;
  const languages = languagesSignal.value;
  const direction = resolveDirection(languageCode, languages);
  return direction;
}

/** true while an AsideLayout is on screen (no header, the sidebar is always there, no mega menu). */
export const isAsideLayoutSignal = signal<boolean>(false);

/** true on small screens (below the lg breakpoint, 1024px). Kept up to date by watchSmallScreen(). */
export const isSmallScreenSignal = signal<boolean>(false);

function readIsDesktopSidebar(): boolean {
  const isMenuVisible = isMenuVisibleSignal.value;
  const isSidebarMode = navigationModeSignal.value === "sidebar";
  const isAsideLayout = isAsideLayoutSignal.value;
  return isMenuVisible && (isSidebarMode || isAsideLayout);
}

/**
 * true when a sidebar belongs on desktop screens: the menu is on and the navigation mode is "sidebar"
 * (or an AsideLayout is used, which has no mega menu).
 * In "megamenu" mode the header shows the menu instead; small screens always use the drawer.
 * Own layouts use it to show or hide their menu column.
 */
export const isDesktopSidebarSignal = computed(readIsDesktopSidebar);

function readIsRailEverywhere(): boolean {
  const isAsideLayout = isAsideLayoutSignal.value;
  const isSmallScreen = isSmallScreenSignal.value;
  const isCollapsed = isSidebarCollapsedSignal.value;
  return isAsideLayout && (isSmallScreen || isCollapsed);
}

/**
 * true when the sidebar is an icon rail on EVERY screen size: AsideLayout on a small screen (always collapsed)
 * or AsideLayout collapsed on desktop. The rail classes then have no "lg:" prefix.
 */
export const isRailEverywhereSignal = computed(readIsRailEverywhere);

/** Current text direction, worked out from the language. */
export const directionSignal = computed(readDirection);

function readIsDarkTheme(): boolean {
  return themeModeSignal.value === "dark";
}

/** true when the current theme is a dark theme. */
export const isDarkThemeSignal = computed(readIsDarkTheme);
