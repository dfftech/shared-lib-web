// top-menu.ts — TypeScript only: the own menu in the header (AppLayout headerMenu / Header menu).
// A few quick links (shell pages and page MFEs of env.mfe.js); the main menu stays in the sidebar.
// Change TOP_MENU_POSITION to "left" or "right" to move it.
// Not passed in "megamenu" mode: an own header menu is shown INSTEAD of the mega menu bar, which would hide the menu.
import { navigationModeSignal, type TranslateFunction } from "shared-lib-web";
import type { HeaderMenuPosition } from "shared-lib-web/layout";
/** Where the top menu sits in the header: "left" (after the brand), "center" (default) or "right". */
export const TOP_MENU_POSITION: HeaderMenuPosition = "center";
/** One link of the top menu: the page (a menu href), its text key and the text when the key is missing. */
export interface TopMenuLinkType {
  page: string;
  textKey: string;
  fallbackText: string;
}
/** The links of the top menu: shell pages (SHELL_PAGES in shell.tsx) and paths of env.mfe.js. */
const TOP_MENU_LINKS: TopMenuLinkType[] = [
  { page: "/dashboard", textKey: "topMenu.dashboard", fallbackText: "Dashboard" },
  { page: "/app-settings", textKey: "topMenu.forms", fallbackText: "Forms" },
  { page: "/profiles", textKey: "topMenu.profiles", fallbackText: "Profiles" },
  { page: "/settings", textKey: "topMenu.settings", fallbackText: "Settings" },
];
/** One link, ready to show. */
export interface TopMenuItemType {
  page: string;
  text: string;
}
/** The translated text, or the fallback when the texts have no such key (translate returns the key itself). */
function readLinkText(t: TranslateFunction, link: TopMenuLinkType): string {
  const text = t(link.textKey);
  return text === link.textKey ? link.fallbackText : text;
}
/** The links with their texts. */
export function buildTopMenuItems(t: TranslateFunction): TopMenuItemType[] {
  const items: TopMenuItemType[] = [];
  for (const link of TOP_MENU_LINKS) {
    const text = readLinkText(t, link);
    items.push({ page: link.page, text: text });
  }
  return items;
}
/** true when the top menu is shown: not in "megamenu" mode (the mega menu bar keeps the header there). */
export function readIsTopMenuShown(): boolean {
  return navigationModeSignal.value !== "megamenu";
}
