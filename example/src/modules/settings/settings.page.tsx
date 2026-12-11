// settings.page.tsx — view only. Branches come from the backend (app-init/app-init.service.ts), languages and themes from config.ts.
import {
  ArticleLayout,
  ContentLayout,
  TypeButton,
  TypeIcon,
  handleBranchSelect,
  readBranchName,
  type BranchOption,
  type LanguageOption,
  type Theme,
  type ThemeMode,
} from "shared-lib-web";
import type { ReactElement } from "react";
import {
  handleSettingsLanguageClick,
  handleSettingsMenuClick,
  handleSettingsNavigationClick,
  handleSettingsThemeClick,
  useSettings,
} from "./settings.page.ts";
import { handleLayoutChoiceClick } from "../../layout/layout-choice.ts";

/** One button per branch; the click selects it (saved, sent as x-branch-id). */
function buildBranchButtons(branches: BranchOption[], activeId: string): ReactElement[] {
  const buttons: ReactElement[] = [];
  for (const branch of branches) {
    const isActive = branch.id === activeId;
    const name = readBranchName(branch);
    const button = (
      <TypeButton
        key={branch.id}
        action={isActive ? "primary" : "ghost"}
        className={isActive ? undefined : "border border-base-300"}
        size="sm"
        icon="Store"
        label={name}
        dataValue={branch.id}
        disabled={branch.isDisabled}
        onPress={handleBranchSelect}
      />
    );
    buttons.push(button);
  }
  return buttons;
}

function buildLanguageButtons(languages: LanguageOption[], activeCode: string): ReactElement[] {
  const buttons: ReactElement[] = [];
  for (const language of languages) {
    const isActive = language.code === activeCode;
    const label = `${language.flag ?? ""} ${language.label}`;
    const button = (
      <TypeButton
        key={language.code}
        action={isActive ? "primary" : "ghost"}
        className={isActive ? undefined : "border border-base-300"}
        size="sm"
        label={label}
        dataValue={language.code}
        onPress={handleSettingsLanguageClick}
      />
    );
    buttons.push(button);
  }
  return buttons;
}

/** Light / Dark button, with the colours of its theme (company pair, else DaisyUI). */
function buildThemeButton(mode: ThemeMode, label: string, previewTheme: Theme, activeMode: ThemeMode): ReactElement {
  const isActive = mode === activeMode;
  return (
    <button
      key={mode}
      type="button"
      className={isActive ? "btn btn-sm btn-primary gap-2" : "btn btn-sm btn-ghost gap-2 border border-base-300"}
      aria-pressed={isActive}
      data-value={mode}
      onClick={handleSettingsThemeClick}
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
}
export function SettingsPage() {
  const {
    titleText,
    branches,
    branchId,
    branchTitle,
    hasMenu,
    languageTitle,
    themeTitle,
    navigationTitle,
    sidebarText,
    megaMenuText,
    navigationMode,
    layoutTitle,
    singleLayoutText,
    mainLayoutText,
    asideLayoutText,
    menuTitle,
    menuOnText,
    menuOffText,
    isMenuVisible,
    layoutChoice,
    currentText,
    locale,
    languages,
    themeMode,
    themePair,
    lightText,
    darkText,
  } = useSettings();
  const isSidebarMode = navigationMode === "sidebar";
  const branchButtons = buildBranchButtons(branches, branchId);
  const hasBranches = branchButtons.length > 0;
  const languageButtons = buildLanguageButtons(languages, locale);
  const lightThemeButton = buildThemeButton("light", lightText, themePair.light, themeMode);
  const darkThemeButton = buildThemeButton("dark", darkText, themePair.dark, themeMode);

  return (
    <>
      <ArticleLayout>
        <h2 className="text-2xl font-bold text-primary">{titleText}</h2>
        <p className="mt-1 opacity-70">{currentText}</p>
      </ArticleLayout>
      <ContentLayout className="mt-4 space-y-6">
        {/* Only when the backend sent branches (null or [] = no section). */}
        {hasBranches ? (
          <div>
            <h3 className="mb-2 font-semibold">{branchTitle}</h3>
            <div className="flex flex-wrap gap-2">{branchButtons}</div>
          </div>
        ) : null}
        {/* Only when there is a language list (lang null = only the default language). */}
        {languageButtons.length > 0 ? (
          <div>
            <h3 className="mb-2 font-semibold">{languageTitle}</h3>
            <div className="flex flex-wrap gap-2">{languageButtons}</div>
          </div>
        ) : null}
        {/* No menu items (nav null / []) or AsideLayout (no mega menu): no sidebar / mega menu choice. */}
        {!hasMenu || layoutChoice === "aside" ? null : (
          <div>
            <h3 className="mb-2 font-semibold">{navigationTitle}</h3>
            <div className="join">
              <TypeButton
                action={isSidebarMode ? "primary" : "ghost"}
                size="sm"
                icon="PanelLeft"
                label={sidebarText}
                className="join-item border border-base-300"
                dataValue="sidebar"
                onPress={handleSettingsNavigationClick}
              />
              <TypeButton
                action={isSidebarMode ? "ghost" : "primary"}
                size="sm"
                icon="PanelTop"
                label={megaMenuText}
                className="join-item border border-base-300"
                dataValue="megamenu"
                onPress={handleSettingsNavigationClick}
              />
            </div>
          </div>
        )}
        <div>
          <h3 className="mb-2 font-semibold">{menuTitle}</h3>
          <div className="join">
            <TypeButton
              action={isMenuVisible ? "primary" : "ghost"}
              size="sm"
              icon="Eye"
              label={menuOnText}
              className="join-item border border-base-300"
              dataValue="on"
              onPress={handleSettingsMenuClick}
            />
            <TypeButton
              action={isMenuVisible ? "ghost" : "primary"}
              size="sm"
              icon="EyeOff"
              label={menuOffText}
              className="join-item border border-base-300"
              dataValue="off"
              onPress={handleSettingsMenuClick}
            />
          </div>
        </div>
        <div>
          <h3 className="mb-2 font-semibold">{layoutTitle}</h3>
          <div className="join">
            <TypeButton
              action={layoutChoice === "single" ? "primary" : "ghost"}
              size="sm"
              icon="LayoutTemplate"
              label={singleLayoutText}
              className="join-item border border-base-300"
              dataValue="single"
              onPress={handleLayoutChoiceClick}
            />
            <TypeButton
              action={layoutChoice === "main" ? "primary" : "ghost"}
              size="sm"
              icon="Puzzle"
              label={mainLayoutText}
              className="join-item border border-base-300"
              dataValue="main"
              onPress={handleLayoutChoiceClick}
            />
            <TypeButton
              action={layoutChoice === "aside" ? "primary" : "ghost"}
              size="sm"
              icon="PanelLeftDashed"
              label={asideLayoutText}
              className="join-item border border-base-300"
              dataValue="aside"
              onPress={handleLayoutChoiceClick}
            />
          </div>
        </div>
        <div>
          <h3 className="mb-2 font-semibold">{themeTitle}</h3>
          <div className="flex flex-wrap gap-2">
            {lightThemeButton}
            {darkThemeButton}
          </div>
        </div>
      </ContentLayout>
    </>
  );
}
