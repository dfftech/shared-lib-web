// header.tsx
// Top bar.
// - Small screens: menu button opens the drawer.
// - Desktop + sidebar mode: the collapse button is at the bottom of the Sidebar (SidebarCollapseButton).
// - Desktop + megamenu mode: brand, mega menu bar and full-width panel.
// - Right side: branch switcher (when the app passes branches), extra content (for example UserMenu),
//   language and theme switchers.
// - Own menu: <Header menu={<MyMenu />} menuPosition="left" | "center" | "right" /> (default "center"). When a menu is
//   passed it is shown instead of the mega menu bar.

import type { ReactNode } from "react";
import { AppBrand } from "../components/app-brand.tsx";
import { BranchSwitcher } from "../components/branch-switcher.tsx";
import { LanguageSwitcher } from "../components/language-switcher.tsx";
import { SettingsMenu } from "../components/settings-menu.tsx";
import { ThemeSwitcher } from "../components/theme-switcher.tsx";
import { useUi } from "../context/use-ui.ts";
import { readCurrentColors } from "../theme/theme-colors.ts";
import { toggleSidebar } from "../state/sidebar-service.ts";
import { isMenuVisibleSignal, navigationModeSignal } from "../state/signals.ts";
import { TypeIcon } from "../types/type.icon.ts";
import { MegaMenuBar, MegaMenuPanel } from "./mega-menu.tsx";

/** Where an own header menu sits: after the brand, in the middle, or before the switchers. */
export type HeaderMenuPosition = "left" | "center" | "right";

/** Default place of an own header menu. */
export const DEFAULT_HEADER_MENU_POSITION: HeaderMenuPosition = "center";

export interface HeaderProps {
  /** Extra content on the right, for example <UserMenu />. */
  endContent?: ReactNode;
  /** Extra content on the left, after the brand. */
  startContent?: ReactNode;
  /** Own menu in the header (any React content). When set, it is shown instead of the mega menu bar. */
  menu?: ReactNode;
  /** Where the own menu sits. Default "center". */
  menuPosition?: HeaderMenuPosition;
  /** Show the menu button (small screens). Default: the menu is on (isMenuVisibleSignal). */
  showMenuButtons?: boolean;
  /** Show the language / theme switchers (or the settings button). Default true. */
  showSwitchers?: boolean;
  /**
   * true when the header is used in an own layout without the library Sidebar:
   * the brand is always shown on desktop. Default false.
   */
  isStandalone?: boolean;
}

export function Header(props: HeaderProps) {
  const { endContent, startContent, menu, showSwitchers = true, isStandalone = false } = props;
  const menuPosition = props.menuPosition ?? DEFAULT_HEADER_MENU_POSITION;
  const { config, t } = useUi();
  const isMenuVisible = isMenuVisibleSignal.value;
  const showMenuButtons = props.showMenuButtons ?? isMenuVisible;
  const isMegaMenuMode = navigationModeSignal.value === "megamenu";
  const hasOwnMenu = menu !== undefined && menu !== null;
  const isMegaMenu = isMegaMenuMode && isMenuVisible && !hasOwnMenu;
  const leftMenu = hasOwnMenu && menuPosition === "left" ? menu : null;
  const centerMenu = hasOwnMenu && menuPosition === "center" ? menu : null;
  const rightMenu = hasOwnMenu && menuPosition === "right" ? menu : null;
  const isSettingsMenu = config.layout?.headerSettings === "menu";
  const openMenuText = t("ui.openMenu");
  const isBrandAlwaysShown = isMegaMenuMode || isStandalone || !showMenuButtons;
  const brandNameClassName = isBrandAlwaysShown ? undefined : "lg:hidden";
  const brandClassName = isBrandAlwaysShown ? undefined : "lg:hidden";
  const colors = readCurrentColors();

  return (
    <header
      className="navbar sticky top-0 z-30 min-h-16 gap-2 border-b border-base-300 bg-base-100/90 px-2 backdrop-blur lg:px-4"
    >
      <div className="flex flex-none items-center gap-1">
        {showMenuButtons ? (
          <button type="button" className={`btn btn-square btn-ghost lg:hidden ${colors.actionText}`} aria-label={openMenuText} onClick={toggleSidebar}>
            <TypeIcon name="Menu" size={20} />
          </button>
        ) : null}
        <AppBrand className={brandClassName} nameClassName={brandNameClassName} />
        {startContent}
        {leftMenu}
      </div>
      <div className="flex flex-1 items-center justify-center">
        {isMegaMenu ? <MegaMenuBar /> : null}
        {centerMenu}
      </div>
      <div className="flex flex-none items-center gap-1">
        {rightMenu}
        {showSwitchers ? <BranchSwitcher /> : null}
        {showSwitchers && isSettingsMenu ? <SettingsMenu /> : null}
        {showSwitchers && !isSettingsMenu ? <LanguageSwitcher /> : null}
        {showSwitchers && !isSettingsMenu ? <ThemeSwitcher /> : null}
        {endContent}
      </div>
      {isMegaMenu ? <MegaMenuPanel /> : null}
    </header>
  );
}
