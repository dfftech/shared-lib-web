// provider-effects.ts
// Start-up work run once by ThemeProvider and TranslationProvider.
// Kept as top-level functions so they can be passed straight to useEffect.

import { initializeLanguage, readActiveConfig } from "../i18n/locale-service.ts";
import { isTranslationReadySignal } from "../state/signals.ts";
import { startDocumentSync } from "../state/document-sync.ts";
import { effect } from "@preact/signals-react";
import { applySavedThemePair, applyThemePair, followConfigTheme, loadConfigTheme } from "../theme/custom-themes.ts";
import { initializeTheme } from "../theme/theme-service.ts";

/** Empty dependency list: run the effect only once. */
export const RUN_ONCE: never[] = [];

/** Stop functions of the theme work started on mount. */
const themeStops: Array<() => void> = [];
/** Stops following the theme JSON and the company theme. */
function stopThemeOnUnmount(): void {
  for (const stop of themeStops) {
    stop();
  }
  themeStops.length = 0;
}
/**
 * Applies the saved light / dark mode and the saved theme pair (THEME_DATA), starts syncing <html> attributes, loads / follows config.loadTheme and keeps
 * the theme pair in step with the company theme (applyThemePair runs again when either changes).
 */
export function initializeThemeOnMount(): () => void {
  const config = readActiveConfig();
  initializeTheme();
  // The theme pair saved last time (localStorage THEME_DATA) right away, before the theme JSON loads.
  applySavedThemePair();
  startDocumentSync();
  void loadConfigTheme(config);
  const stopFollow = followConfigTheme(config);
  const stopPair = effect(applyThemePair);
  themeStops.push(stopFollow, stopPair);
  return stopThemeOnUnmount;
}
/** Shows the app even when a locale file fails, so the screen is never stuck on loading. */
export function handleLanguageLoadError(error: unknown): void {
  console.error("shared-lib-web: could not load the locale file.", error);
  isTranslationReadySignal.value = true;
}

/** Loads the saved (or default) language. */
export function initializeLanguageOnMount(): void {
  const loadingLanguage = initializeLanguage();
  loadingLanguage.catch(handleLanguageLoadError);
}
