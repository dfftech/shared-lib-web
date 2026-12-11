// theme-service.ts
// Light or dark: the user picks one, it is saved (THEME = "light" | "dark") and shown with the active theme pair.
//
//   changeTheme("dark");   -> themeModeSignal "dark", <html data-theme="org-dark"> (or "dark"), saved to localStorage
//   toggleTheme();         -> light <-> dark
//
// The pair comes from the company theme (CompanyDetails.theme) + the theme JSON (config.loadTheme), see
// custom-themes.ts; without them the DaisyUI "light" / "dark" are used.
// First visit (nothing saved): the browser preference (prefers-color-scheme: dark -> "dark", otherwise "light").
// The <html> attribute is written by state/document-sync.ts.
import type { ThemeMode } from "../interfaces/ui-config.ts";
import { themeModeSignal } from "../state/signals.ts";
import { AppStorage } from "../utils/app-storage.ts";
import { THEME } from "../utils/storage-keys.ts";
/** The two choices, in the order the switchers show them. */
export const THEME_MODES: ThemeMode[] = ["light", "dark"];
const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
/** true for "light" or "dark". */
export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}
/** true when the browser / OS asks for a dark colour scheme. */
function isBrowserDarkPreferred(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  const darkQuery = window.matchMedia(DARK_SCHEME_QUERY);
  return darkQuery.matches;
}
/** The first-visit mode: "dark" or "light" from the browser preference. */
export function readDefaultThemeMode(): ThemeMode {
  const isDarkPreferred = isBrowserDarkPreferred();
  return isDarkPreferred ? "dark" : "light";
}
/**
 * The saved mode, or the default. A saved value that is not "light" / "dark" (for example an old theme name such as
 * "dracula") is logged and replaced by the default.
 */
export function readInitialThemeMode(): ThemeMode {
  const storedMode = AppStorage.getText(THEME);
  if (isThemeMode(storedMode)) {
    return storedMode;
  }
  const defaultMode = readDefaultThemeMode();
  if (storedMode) {
    console.warn(`shared-lib-web: saved theme "${storedMode}" is not "light" or "dark"; using "${defaultMode}".`);
    AppStorage.setData(THEME, defaultMode);
  }
  return defaultMode;
}
/** Switches to light or dark and saves it. Any other value is logged and ignored. */
export function changeTheme(mode: ThemeMode | string): void {
  if (!isThemeMode(mode)) {
    console.warn(`shared-lib-web: changeTheme("${mode}") ignored; use "light" or "dark".`);
    return;
  }
  themeModeSignal.value = mode;
  AppStorage.setData(THEME, mode);
}
/** Light <-> dark. */
export function toggleTheme(): void {
  const isDark = themeModeSignal.peek() === "dark";
  changeTheme(isDark ? "light" : "dark");
}
/** Applies the saved theme mode when it differs (another library copy or tab saved it; not saved again). */
export function applySavedThemeMode(): void {
  const storedMode = AppStorage.getText(THEME);
  if (isThemeMode(storedMode) && storedMode !== themeModeSignal.peek()) {
    themeModeSignal.value = storedMode;
  }
}
/** Sets the saved (or default) mode without saving it again. */
export function initializeTheme(): void {
  themeModeSignal.value = readInitialThemeMode();
}
