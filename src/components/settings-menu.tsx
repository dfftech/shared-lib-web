// settings-menu.tsx
// One settings button that opens a dialog (SettingsDialog, mounted once by SharedWebUiProvider, so openSettings() works anywhere) with the language list (from config.supportLanguages),
// light / dark (the company theme pair, else DaisyUI), the layout (App / Aside, when config.layout.showLayoutChoice) and the navigation
// style. The branches (when the app passes them)
// come first, titled with config.branchLabel.
// Used by the header when config.layout.headerSettings is "menu"; can also be placed anywhere.
// isInSidebar: a full-width "Settings" row for the sidebar (icon only on the collapsed rail, with a rail tooltip).
// In an AsideLayout the navigation style choice is hidden (no mega menu there).

import { signal } from "@preact/signals-react";
import { useLayoutEffect, type MouseEvent, type ReactElement } from "react";
import { useUi } from "../context/use-ui.ts";
import { changeLanguage } from "../i18n/locale-service.ts";
import type { LanguageOption, NavigationMode, ThemeMode } from "../interfaces/ui-config.ts";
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

/** Builds one choice button. */
function buildChoice(
  value: string,
  label: string,
  isActive: boolean,
  onSelect: (event: MouseEvent<HTMLButtonElement>) => void,
  isDisabled: boolean = false,
): ReactElement {
  const colors = readCurrentColors();
  const className = isActive ? `btn btn-sm ${colors.selectedButton}` : "btn btn-sm btn-ghost border border-base-300";
  return (
    <button key={value} type="button" className={className} aria-pressed={isActive} disabled={isDisabled} data-value={value} onClick={onSelect}>
      {label}
    </button>
  );
}

/** Builds the branch buttons (data-value = branch id). */
function buildBranchChoices(branches: BranchOption[], activeId: string): ReactElement[] {
  const choices: ReactElement[] = [];
  for (const branch of branches) {
    const name = readBranchName(branch);
    const isActive = branch.id === activeId;
    const choice = buildChoice(branch.id, name, isActive, handleBranchSelect, branch.isDisabled);
    choices.push(choice);
  }
  return choices;
}

/** Builds the language buttons. */
function buildLanguageChoices(languages: LanguageOption[], activeCode: string): ReactElement[] {
  const choices: ReactElement[] = [];
  for (const language of languages) {
    const label = readLanguageLabel(language);
    const isActive = language.code === activeCode;
    const choice = buildChoice(language.code, label, isActive, handleSettingsLanguageSelect);
    choices.push(choice);
  }
  return choices;
}

/** Builds the Light / Dark buttons, each with the colours of its theme (the company pair, else DaisyUI). */
function buildThemeChoices(activeMode: ThemeMode, t: (key: string) => string): ReactElement[] {
  const pair = themePairSignal.value;
  const choices: ReactElement[] = [];
  for (const mode of THEME_MODES) {
    const isActive = mode === activeMode;
    const colors = readCurrentColors();
    const className = isActive ? `btn btn-sm gap-2 ${colors.selectedButton}` : "btn btn-sm btn-ghost gap-2 border border-base-300";
    const previewTheme = pair[mode];
    const label = t(`ui.${mode}`);
    const choice = (
      <button
        key={mode}
        type="button"
        className={className}
        aria-pressed={isActive}
        data-value={mode}
        onClick={handleSettingsThemeSelect}
      >
        <span data-theme={previewTheme} className="flex gap-0.5 rounded bg-base-100 p-1" aria-hidden="true">
          <span className="size-2 rounded-full bg-primary" />
          <span className="size-2 rounded-full bg-secondary" />
          <span className="size-2 rounded-full bg-accent" />
        </span>
        <TypeIcon name={mode === "dark" ? "Moon" : "Sun"} size={14} />
        {label}
      </button>
    );
    choices.push(choice);
  }
  return choices;
}
/** What the page's SettingsMenu asked for (props); read by the one SettingsDialog the provider mounts. */
interface SettingsOptions {
  showNavigationMode?: boolean;
  showLayoutChoice?: boolean;
}
const settingsOptionsSignal = signal<SettingsOptions>({});
function applySettingsOptions(options: SettingsOptions): void {
  settingsOptionsSignal.value = options;
}
export function SettingsMenu(props: SettingsMenuProps) {
  const { isInSidebar = false, showNavigationMode, showLayoutChoice } = props;
  const { t } = useUi();
  const isCollapsed = isSidebarCollapsedSignal.value || isRailEverywhereSignal.value;
  const showLabel = isInSidebar && !isCollapsed;
  const settingsText = t("ui.settings");
  const colors = readCurrentColors();
  useLayoutEffect(() => {
    if (showNavigationMode !== undefined || showLayoutChoice !== undefined) {
      applySettingsOptions({ showNavigationMode, showLayoutChoice });
    }
  }, [showNavigationMode, showLayoutChoice]);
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
  const colors = readCurrentColors();
  const headingClassName = `mb-2 text-sm font-semibold ${colors.heading}`;
  const branches = branchesSignal.value;
  const hasBranches = branches.length > 0;
  const branchLabelKey = config.branchLabel ?? DEFAULT_BRANCH_LABEL;
  const branchTitle = t(branchLabelKey);
  const branchChoices = buildBranchChoices(branches, branchIdSignal.value);
  const isAsideLayout = isAsideLayoutSignal.value;
  // No menu (nav null / []): there is nothing to show as sidebar or mega menu.
  const hasMenu = navigationSignal.value.length > 0;
  const isNavigationModeAllowed = hasMenu && !isAsideLayout;
  const hasLanguages = languages.length > 1;
  const isOpen = isSettingsOpenSignal.value;
  const navigationMode = navigationModeSignal.value;
  const settingsText = t("ui.settings");
  const languageChoices = buildLanguageChoices(languages, locale);
  const themeChoices = buildThemeChoices(themeMode, t);
  const sidebarText = t("ui.sidebar");
  const megaMenuText = t("ui.megaMenu");
  const layoutChoice = layoutChoiceSignal.value;
  const appLayoutText = t("ui.appLayout");
  const asideLayoutText = t("ui.asideLayout");
  const appLayoutChoice = buildChoice("app", appLayoutText, layoutChoice === "app", handleSettingsLayoutSelect);
  const asideLayoutChoice = buildChoice("aside", asideLayoutText, layoutChoice === "aside", handleSettingsLayoutSelect);
  const sidebarChoice = buildChoice("sidebar", sidebarText, navigationMode === "sidebar", handleSettingsNavigationSelect);
  const megaMenuChoice = buildChoice("megamenu", megaMenuText, navigationMode === "megamenu", handleSettingsNavigationSelect);
  const showNavigationMode = isNavigationModeAllowed && (options.showNavigationMode ?? true);
  const showLayoutChoice = options.showLayoutChoice ?? config.layout?.showLayoutChoice ?? true;
  return (
    <TypeModal isOpen={isOpen} title={settingsText} onClose={closeSettings}>
        <div className="flex flex-col gap-5">
          {hasBranches ? (
            <section>
              <h4 className={headingClassName}>{branchTitle}</h4>
              <div className="flex flex-wrap gap-2">{branchChoices}</div>
            </section>
          ) : null}
          {hasLanguages ? (
            <section>
              <h4 className={headingClassName}>{t("ui.language")}</h4>
              <div className="flex flex-wrap gap-2">{languageChoices}</div>
            </section>
          ) : null}
          <section>
            <h4 className={headingClassName}>{t("ui.theme")}</h4>
            <div className="flex flex-wrap gap-2">{themeChoices}</div>
          </section>
          {showLayoutChoice ? (
            <section>
              <h4 className={headingClassName}>{t("ui.layout")}</h4>
              <div className="flex flex-wrap gap-2">
                {appLayoutChoice}
                {asideLayoutChoice}
              </div>
            </section>
          ) : null}
          {showNavigationMode ? (
            <section>
              <h4 className={headingClassName}>{t("ui.navigationMode")}</h4>
              <div className="flex flex-wrap gap-2">
                {sidebarChoice}
                {megaMenuChoice}
              </div>
            </section>
          ) : null}
        </div>
    </TypeModal>
  );
}
