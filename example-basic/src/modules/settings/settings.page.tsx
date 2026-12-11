// settings.page.tsx — view only. Basic example: one language and no branches, so no language or store section.
import { ArticleLayout, ContentLayout, TypeButton, TypeIcon, type Theme, type ThemeMode } from "shared-lib-web";
import type { ReactElement } from "react";
import { handleSettingsMenuClick, handleSettingsNavigationClick, handleSettingsThemeClick, useSettings } from "./settings.page.ts";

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
    currentText,
    themeTitle,
    lightText,
    darkText,
    themeMode,
    themePair,
    navigationTitle,
    sidebarText,
    megaMenuText,
    navigationMode,
    hasMenu,
    menuTitle,
    menuOnText,
    menuOffText,
    isMenuVisible,
  } = useSettings();
  const isSidebarMode = navigationMode === "sidebar";
  const lightThemeButton = buildThemeButton("light", lightText, themePair.light, themeMode);
  const darkThemeButton = buildThemeButton("dark", darkText, themePair.dark, themeMode);

  return (
    <>
      <ArticleLayout>
        <h2 className="text-2xl font-bold text-primary">{titleText}</h2>
        <p className="mt-1 opacity-70">{currentText}</p>
      </ArticleLayout>
      <ContentLayout className="mt-4 space-y-6">
        {/* No menu items yet: no sidebar / mega menu choice. */}
        {hasMenu ? (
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
        ) : null}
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
