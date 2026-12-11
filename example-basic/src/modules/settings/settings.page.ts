// settings.page.ts — TypeScript only. Basic example: one language and no branches, so only theme and menu settings.
//   const { theme, t } = useUi();                     // values (re-render on change)
//   changeTheme("dark"); changeNavigationMode("megamenu"); setMenuVisible(false);
import {
  changeNavigationMode,
  changeTheme,
  isMenuVisibleSignal,
  navigationModeSignal,
  navigationSignal,
  readDataValue,
  setMenuVisible,
  themePairSignal,
  useUi,
  type NavigationMode,
  type ThemeMode,
  type ThemePairNames,
} from "shared-lib-web";
import type { MouseEvent } from "react";

export interface SettingsModel {
  titleText: string;
  currentText: string;
  themeTitle: string;
  lightText: string;
  darkText: string;
  /** "light" or "dark" (what the user picked). */
  themeMode: ThemeMode;
  /** data-theme names of the light / dark theme (company pair, else DaisyUI), for the colour previews. */
  themePair: ThemePairNames;
  navigationTitle: string;
  sidebarText: string;
  megaMenuText: string;
  navigationMode: NavigationMode;
  /** false while there are no menu items: no sidebar / mega menu choice. */
  hasMenu: boolean;
  menuTitle: string;
  menuOnText: string;
  menuOffText: string;
  isMenuVisible: boolean;
}

/** Theme buttons carry "light" or "dark" in data-value. */
export function handleSettingsThemeClick(event: MouseEvent<HTMLButtonElement>): void {
  const mode = readDataValue(event);
  if (mode) {
    changeTheme(mode);
  }
}

/** Menu mode buttons carry "sidebar" or "megamenu" in data-value. */
export function handleSettingsNavigationClick(event: MouseEvent<HTMLButtonElement>): void {
  const mode = readDataValue(event) as NavigationMode;
  changeNavigationMode(mode);
}

/** Menu buttons carry "on" or "off" in data-value: the menu is switched at runtime, no reload. */
export function handleSettingsMenuClick(event: MouseEvent<HTMLButtonElement>): void {
  const isVisible = readDataValue(event) === "on";
  setMenuVisible(isVisible);
}

export function useSettings(): SettingsModel {
  const { t, locale, theme, direction, themeMode } = useUi();
  const currentParams = { locale: locale, theme: theme, direction: direction };
  return {
    titleText: t("settings.title"),
    currentText: t("settings.current", currentParams),
    themeTitle: t("settings.theme"),
    lightText: t("ui.light"),
    darkText: t("ui.dark"),
    themeMode: themeMode,
    themePair: themePairSignal.value,
    navigationTitle: t("settings.navigation"),
    sidebarText: t("settings.sidebar"),
    megaMenuText: t("settings.megamenu"),
    navigationMode: navigationModeSignal.value,
    hasMenu: navigationSignal.value.length > 0,
    menuTitle: t("settings.menu"),
    menuOnText: t("settings.menuOn"),
    menuOffText: t("settings.menuOff"),
    isMenuVisible: isMenuVisibleSignal.value,
  };
}
