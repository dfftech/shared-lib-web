// settings-menu.tsx
// One settings button that opens a dialog (SettingsDialog, mounted once by SharedWebUiProvider, so openSettings() works anywhere) with the language list (from config.supportLanguages),
// light / dark (the company theme pair, else DaisyUI), the layout (App / Aside, when config.layout.showLayoutChoice) and the navigation
// style, each as a dropdown row. At the top: the user details card (config.layout.showUserDetails / userDetailFields),
// then the branches dropdown (when the app passes branches), titled with config.branchLabel (default "Branch").
// Used by the header when config.layout.headerSettings is "menu"; can also be placed anywhere.
// isInSidebar: a full-width "Settings" row for the sidebar (icon only on the collapsed rail, with a rail tooltip).
// In an AsideLayout the navigation style choice is hidden (no mega menu there).

import { signal } from "@preact/signals-react";
import { useLayoutEffect, type MouseEvent } from "react";
import { useUi } from "../context/use-ui.ts";
import { changeLanguage } from "../i18n/locale-service.ts";
import type { LanguageOption, NavigationMode, ThemeMode, UserDetailField } from "../interfaces/ui-config.ts";
import { changeLayoutChoice, layoutChoiceSignal, toLayoutChoice } from "../state/layout-choice-service.ts";
import { changeNavigationMode } from "../state/navigation-service.ts";
import {
  isAsideLayoutSignal,
  isRailEverywhereSignal,
  isSettingsOpenSignal,
  isSidebarCollapsedSignal,
  navigationModeSignal,
  navigationSignal,
  themePairSignal,
} from "../state/signals.ts";
import { readCurrentColors } from "../theme/theme-colors.ts";
import { changeTheme, THEME_MODES } from "../theme/theme-service.ts";
import { TypeIcon } from "../types/type.icon.ts";
import { TypeModal } from "../types/type.modal.tsx";
import { readDataValue } from "../utils/event-util.ts";
import { SettingsDropdown, type SettingsDropdownOption } from "./settings-dropdown.tsx";
import { SettingsUserDetails } from "./settings-user-details.tsx";
import { readLanguageLabel } from "./language-switcher.tsx";
import { DEFAULT_BRANCH_LABEL, readBranchName } from "./branch-switcher.tsx";
import type { BranchOption } from "../interfaces/app-types.ts";
import { branchesSignal, branchIdSignal, handleBranchSelect } from "../state/branch-service.ts";

export interface SettingsMenuProps {
  /** Show the sidebar / mega menu choice. Default true. Never shown without menu items or in an AsideLayout. */
  showNavigationMode?: boolean;
  /** Sidebar look: full-width row with the label; icon only on the collapsed rail. Default false. */
  isInSidebar?: boolean;
  /** Show the App layout / Aside layout choice. Default config.layout.showLayoutChoice (true). */
  showLayoutChoice?: boolean;
  /** Show the user details card at the top. Default config.layout.showUserDetails (true). */
  showUserDetails?: boolean;
  /** Fields of the user details card. Default config.layout.userDetailFields (all). */
  userDetailFields?: UserDetailField[];
}

export function openSettings(): void {
  isSettingsOpenSignal.value = true;
}

export function closeSettings(): void {
  isSettingsOpenSignal.value = false;
}

/** Language buttons carry the code in data-value. */
export function handleSettingsLanguageSelect(event: MouseEvent<HTMLButtonElement>): void {
  const languageCode = readDataValue(event);
  void changeLanguage(languageCode);
}

/** Theme buttons carry "light" or "dark" in data-value. */
export function handleSettingsThemeSelect(event: MouseEvent<HTMLButtonElement>): void {
  const mode = readDataValue(event);
  changeTheme(mode);
}

/** Navigation buttons carry "sidebar" or "megamenu" in data-value. */
export function handleSettingsNavigationSelect(event: MouseEvent<HTMLButtonElement>): void {
  const mode = readDataValue(event) as NavigationMode;
  changeNavigationMode(mode);
}

/** Layout buttons carry "app" or "aside" in data-value. Saved as LAYOUT_CHOICE; the app switches its layout. */
export function handleSettingsLayoutSelect(event: MouseEvent<HTMLButtonElement>): void {
  const value = readDataValue(event);
  const choice = toLayoutChoice(value);
  changeLayoutChoice(choice);
}

/** Builds the branch options (value = branch id). */
function buildBranchOptions(branches: BranchOption[], activeId: string): SettingsDropdownOption[] {
  const options: SettingsDropdownOption[] = [];
  for (const branch of branches) {
    const label = readBranchName(branch);
    const isActive = branch.id === activeId;
    options.push({ value: branch.id, label: label, isActive: isActive, isDisabled: branch.isDisabled });
  }
  return options;
}
/** Builds the language options. */
function buildLanguageOptions(languages: LanguageOption[], activeCode: string): SettingsDropdownOption[] {
  const options: SettingsDropdownOption[] = [];
  for (const language of languages) {
    const label = readLanguageLabel(language);
    const isActive = language.code === activeCode;
    options.push({ value: language.code, label: label, isActive: isActive });
  }
  return options;
}
/** Builds the Light / Dark options, each with the colour dots of its theme (the company pair, else DaisyUI). */
function buildThemeOptions(activeMode: ThemeMode, t: (key: string) => string): SettingsDropdownOption[] {
  const pair = themePairSignal.value;
  const options: SettingsDropdownOption[] = [];
  for (const mode of THEME_MODES) {
    const previewTheme = pair[mode];
    const label = t(`ui.${mode}`);
    const preview = (
      <span data-theme={previewTheme} className="flex shrink-0 gap-0.5 rounded bg-base-100 p-1" aria-hidden="true">
        <span className="size-2 rounded-full bg-primary" />
        <span className="size-2 rounded-full bg-secondary" />
        <span className="size-2 rounded-full bg-accent" />
      </span>
    );
    options.push({ value: mode, label: label, isActive: mode === activeMode, preview: preview });
  }
  return options;
}
/** What the page's SettingsMenu asked for (props); read by the one SettingsDialog the provider mounts. */
interface SettingsOptions {
  showNavigationMode?: boolean;
  showLayoutChoice?: boolean;
  showUserDetails?: boolean;
  userDetailFields?: UserDetailField[];
}
const settingsOptionsSignal = signal<SettingsOptions>({});
function applySettingsOptions(options: SettingsOptions): void {
  settingsOptionsSignal.value = options;
}
export function SettingsMenu(props: SettingsMenuProps) {
  const { isInSidebar = false, showNavigationMode, showLayoutChoice, showUserDetails, userDetailFields } = props;
  const { t } = useUi();
  const isCollapsed = isSidebarCollapsedSignal.value || isRailEverywhereSignal.value;
  const showLabel = isInSidebar && !isCollapsed;
  const settingsText = t("ui.settings");
  const colors = readCurrentColors();
  useLayoutEffect(() => {
    const hasOptions = showNavigationMode !== undefined || showLayoutChoice !== undefined || showUserDetails !== undefined || userDetailFields !== undefined;
    if (hasOptions) {
      applySettingsOptions({ showNavigationMode, showLayoutChoice, showUserDetails, userDetailFields });
    }
  }, [showNavigationMode, showLayoutChoice, showUserDetails, userDetailFields]);
  return (
    <>
      {isInSidebar ? (
        <div data-rail-tip={isCollapsed ? settingsText : undefined}>
          <button
            type="button"
            className={isCollapsed ? `btn btn-ghost w-full justify-center px-0 ${colors.actionText}` : `btn btn-ghost w-full justify-start gap-3 ${colors.actionText}`}
            aria-label={settingsText}
            onClick={openSettings}
          >
            <TypeIcon name="Settings" size={18} />
            {showLabel ? <span className="font-normal">{settingsText}</span> : null}
          </button>
        </div>
      ) : (
        <button type="button" className={`btn btn-ghost btn-sm btn-square ${colors.actionText}`} aria-label={settingsText} title={settingsText} onClick={openSettings}>
          <TypeIcon name="Settings" size={18} />
        </button>
      )}
    </>
  );
}

export function SettingsDialog() {
  const { t, config, languages, locale, themeMode } = useUi();
  const options = settingsOptionsSignal.value;
  const branches = branchesSignal.value;
  const hasBranches = branches.length > 0;
  const branchLabelKey = config.branchLabel ?? DEFAULT_BRANCH_LABEL;
  const branchTitle = t(branchLabelKey);
  const branchOptions = buildBranchOptions(branches, branchIdSignal.value);
  const isAsideLayout = isAsideLayoutSignal.value;
  // No menu (nav null / []): there is nothing to show as sidebar or mega menu.
  const hasMenu = navigationSignal.value.length > 0;
  const isNavigationModeAllowed = hasMenu && !isAsideLayout;
  const hasLanguages = languages.length > 1;
  const isOpen = isSettingsOpenSignal.value;
  const navigationMode = navigationModeSignal.value;
  const settingsText = t("ui.settings");
  const languageOptions = buildLanguageOptions(languages, locale);
  const themeOptions = buildThemeOptions(themeMode, t);
  const layoutChoice = layoutChoiceSignal.value;
  const layoutOptions: SettingsDropdownOption[] = [
    { value: "app", label: t("ui.appLayout"), isActive: layoutChoice === "app" },
    { value: "aside", label: t("ui.asideLayout"), isActive: layoutChoice === "aside" },
  ];
  const navigationOptions: SettingsDropdownOption[] = [
    { value: "sidebar", label: t("ui.sidebar"), isActive: navigationMode === "sidebar" },
    { value: "megamenu", label: t("ui.megaMenu"), isActive: navigationMode === "megamenu" },
  ];
  const showNavigationMode = isNavigationModeAllowed && (options.showNavigationMode ?? true);
  const showLayoutChoice = options.showLayoutChoice ?? config.layout?.showLayoutChoice ?? true;
  const showUserDetails = options.showUserDetails ?? config.layout?.showUserDetails ?? true;
  const userDetailFields = options.userDetailFields ?? config.layout?.userDetailFields;
  return (
    <TypeModal isOpen={isOpen} title={settingsText} onClose={closeSettings}>
      <div className="flex flex-col gap-4">
        {showUserDetails ? <SettingsUserDetails fields={userDetailFields} /> : null}
        {hasBranches ? <SettingsDropdown icon="Store" label={branchTitle} options={branchOptions} onSelect={handleBranchSelect} /> : null}
        {hasLanguages ? <SettingsDropdown icon="Languages" label={t("ui.language")} options={languageOptions} onSelect={handleSettingsLanguageSelect} /> : null}
        <SettingsDropdown icon="Palette" label={t("ui.theme")} options={themeOptions} onSelect={handleSettingsThemeSelect} />
        {showLayoutChoice ? <SettingsDropdown icon="LayoutDashboard" label={t("ui.layout")} options={layoutOptions} onSelect={handleSettingsLayoutSelect} /> : null}
        {showNavigationMode ? <SettingsDropdown icon="PanelLeft" label={t("ui.navigationMode")} options={navigationOptions} onSelect={handleSettingsNavigationSelect} /> : null}
      </div>
    </TypeModal>
  );
}
