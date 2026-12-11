// custom-themes.ts
// The company theme pair: CompanyDetails.theme ("org") + the theme JSON of config.loadTheme
// (for example sor /content-load?query=theme.org, requested with the company theme name):
//
//   [{ "name": "org-dark",  "isDark": true,  "variables": { "color-base-100": "oklch(13% 0.028 261.692)", ... } },
//    { "name": "org-light", "isDark": false, "variables": { ... } }]
//
// The theme name is CompanyDetails.theme, else .tenant, else "default" (readCompanyThemeName).
// The entries of the company theme are the ones named "org" or "org-<anything>"; isDark picks the dark one, the
// other is the light one (both may even be named "org"). An object keyed by theme name is accepted too.
// They are written as ONE <style> element, always with the names "<theme>-light" / "<theme>-dark":
//   [data-theme="org-light"] { color-scheme: light; --color-base-100: ...; }
//   [data-theme="org-dark"]  { color-scheme: dark;  --color-base-100: ...; }
// No company theme: the DaisyUI "light" / "dark". Any failure (loader error, missing light or dark entry, bad name)
// is logged with console.error and the DaisyUI pair is used.
import type { CustomTheme, CustomThemeMap, CustomThemes, CustomThemesModule, UiConfig } from "../interfaces/ui-config.ts";
import {
  companyDetailsSignal,
  DAISYUI_THEME_PAIR,
  themePairSignal,
  uiConfigSignal,
  type ThemePairNames,
} from "../state/signals.ts";
import { signal } from "@preact/signals-react";
import { isSignalSource } from "../utils/signal-source.ts";
import { readCompanyThemeName } from "../state/company-service.ts";
const STYLE_ELEMENT_ID = "shared-lib-web-custom-themes";
/** Theme names: lowercase letters, digits and "-" (they go into a CSS selector). */
const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/;
/** Variable names, with or without the leading "--". */
const SAFE_VARIABLE = /^(--)?[a-z0-9][a-z0-9-]*$/i;
/** Characters that could end the CSS rule (values come from JSON, maybe from a server). */
const UNSAFE_VALUE = /[;{}<>"\\]/;
const VARIABLE_PREFIX = "--";
const LOG_PREFIX = "shared-lib-web:";
/** The theme JSON (config.loadTheme or setCustomThemes) as a list. */
export const customThemesSignal = signal<CustomTheme[]>([]);
/** false while config.loadTheme has not answered (no error is logged for a missing pair meanwhile). */
export const isThemeListReadySignal = signal<boolean>(false);
/** The light and the dark theme of the company theme. */
export interface ThemePair {
  light: CustomTheme;
  dark: CustomTheme;
}
/** "color-primary" -> "--color-primary" ("--color-primary" stays). */
function toVariableName(key: string): string {
  const hasPrefix = key.startsWith(VARIABLE_PREFIX);
  return hasPrefix ? key : `${VARIABLE_PREFIX}${key}`;
}
/** The CSS lines of the variables; unsafe names or values are skipped. */
function buildVariableLines(variables: Record<string, string>): string[] {
  const lines: string[] = [];
  const entries = Object.entries(variables);
  for (const [key, value] of entries) {
    const valueText = String(value);
    const isSafeKey = SAFE_VARIABLE.test(key);
    const isUnsafeValue = UNSAFE_VALUE.test(valueText);
    if (!isSafeKey || isUnsafeValue) {
      continue;
    }
    const variableName = toVariableName(key);
    lines.push(`  ${variableName}: ${valueText};`);
  }
  return lines;
}
/** true when the theme has a usable name. */
export function isValidCustomTheme(theme: CustomTheme): boolean {
  const hasName = typeof theme?.name === "string";
  return hasName && SAFE_NAME.test(theme.name);
}
/** The CSS rule of one theme under a data-theme name: [data-theme="org-dark"] { color-scheme: dark; --...; } */
export function buildCustomThemeCss(theme: CustomTheme, dataThemeName: string = theme.name): string {
  const isSafeName = SAFE_NAME.test(dataThemeName);
  if (!isSafeName) {
    return "";
  }
  const colorScheme = theme.isDark ? "dark" : "light";
  const variableLines = buildVariableLines(theme.variables ?? {});
  const bodyLines = [`  color-scheme: ${colorScheme};`, ...variableLines];
  const bodyText = bodyLines.join("\n");
  return `[data-theme="${dataThemeName}"] {\n${bodyText}\n}`;
}
/** Writes the CSS into the one <style> element of the custom themes (created on first use). */
function writeThemeStyle(cssText: string): void {
  if (typeof document === "undefined") {
    return;
  }
  let styleElement = document.getElementById(STYLE_ELEMENT_ID);
  if (!styleElement) {
    styleElement = document.createElement("style");
    styleElement.id = STYLE_ELEMENT_ID;
    document.head.append(styleElement);
  }
  styleElement.textContent = cssText;
}
/** true for a plain object (not null, not a list). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  const isObject = typeof value === "object" && value !== null;
  return isObject && !Array.isArray(value);
}
/** The themes of an object keyed by theme name; an entry without "name" gets its key as name. */
function readThemeMapEntries(themeMap: CustomThemeMap): CustomTheme[] {
  const themeList: CustomTheme[] = [];
  const entries = Object.entries(themeMap);
  for (const [key, entry] of entries) {
    if (!isPlainObject(entry)) {
      continue;
    }
    const hasName = typeof entry.name === "string";
    const name = hasName ? entry.name : key;
    themeList.push({ ...entry, name } as CustomTheme);
  }
  return themeList;
}
/** The themes as a list: a list stays, an object keyed by theme name becomes a list, anything else is []. */
export function toCustomThemeList(themes?: CustomThemes | null): CustomTheme[] {
  if (Array.isArray(themes)) {
    return themes;
  }
  if (isPlainObject(themes)) {
    return readThemeMapEntries(themes as CustomThemeMap);
  }
  return [];
}
/** true when the value is a JSON module ({ default: themes }), not a theme map with a theme called "default". */
function isThemesJsonModule(themesModule: CustomThemesModule): themesModule is { default: CustomThemes } {
  if (!isPlainObject(themesModule)) {
    return false;
  }
  const defaultValue = themesModule.default;
  if (Array.isArray(defaultValue)) {
    return true;
  }
  return isPlainObject(defaultValue) && !("variables" in defaultValue);
}
/** The themes inside a loader result: the list / object, or the default export of a JSON module. */
export function unwrapThemesModule(themesModule: CustomThemesModule | null | undefined): CustomTheme[] {
  if (!themesModule) {
    return [];
  }
  const isJsonModule = isThemesJsonModule(themesModule);
  if (isJsonModule) {
    return toCustomThemeList(themesModule.default);
  }
  return toCustomThemeList(themesModule as CustomThemes);
}
/** true when the entry belongs to the company theme: named "org" or "org-<anything>". */
function isThemeOf(theme: CustomTheme, baseName: string): boolean {
  if (!isValidCustomTheme(theme)) {
    return false;
  }
  return theme.name === baseName || theme.name.startsWith(`${baseName}-`);
}
/**
 * The light and dark theme of the company theme ("org"), picked by isDark. null when either is missing
 * (the reason is logged).
 */
export function findThemePair(themes: CustomTheme[], baseName: string): ThemePair | null {
  let light: CustomTheme | undefined;
  let dark: CustomTheme | undefined;
  for (const theme of themes) {
    const belongs = isThemeOf(theme, baseName);
    if (!belongs) {
      continue;
    }
    if (theme.isDark === true) {
      dark = dark ?? theme;
    } else {
      light = light ?? theme;
    }
  }
  if (!light || !dark) {
    const missing = !light && !dark ? "a light and a dark" : !light ? "a light (isDark: false)" : "a dark (isDark: true)";
    console.error(`${LOG_PREFIX} theme "${baseName}" has no ${missing} entry in the theme JSON; using DaisyUI light / dark.`);
    return null;
  }
  return { light: light, dark: dark };
}
/** Uses the DaisyUI light / dark (removes the custom CSS). */
function useDaisyUiPair(): void {
  writeThemeStyle("");
  themePairSignal.value = DAISYUI_THEME_PAIR;
}
/**
 * Picks the theme pair from the company theme and the theme JSON, writes its CSS and switches <html data-theme>.
 * Runs again whenever the company details or the theme JSON change. Any failure: logged, DaisyUI light / dark.
 */
export function applyThemePair(): void {
  const details = companyDetailsSignal.value;
  const themes = customThemesSignal.value;
  const isReady = isThemeListReadySignal.value;
  if (!details) {
    // No company details (yet): DaisyUI.
    useDaisyUiPair();
    return;
  }
  const rawName = readCompanyThemeName(details);
  const trimmedName = rawName.trim();
  const baseName = trimmedName.toLowerCase();
  const hasNamedTheme = Boolean(details.theme || details.tenant);
  if (!SAFE_NAME.test(baseName)) {
    console.error(`${LOG_PREFIX} company theme "${baseName}" is not a valid theme name; using DaisyUI light / dark.`);
    useDaisyUiPair();
    return;
  }
  if (!isReady) {
    // The theme JSON is still loading: DaisyUI meanwhile, no error yet.
    useDaisyUiPair();
    return;
  }
  if (!hasNamedTheme && themes.length === 0) {
    // Neither theme nor tenant, and no theme JSON: DaisyUI without an error.
    useDaisyUiPair();
    return;
  }
  try {
    const pair = findThemePair(themes, baseName);
    if (!pair) {
      useDaisyUiPair();
      return;
    }
    const names: ThemePairNames = { light: `${baseName}-light`, dark: `${baseName}-dark` };
    const lightCss = buildCustomThemeCss({ ...pair.light, isDark: false }, names.light);
    const darkCss = buildCustomThemeCss({ ...pair.dark, isDark: true }, names.dark);
    writeThemeStyle(`${lightCss}\n\n${darkCss}`);
    themePairSignal.value = names;
  } catch (error) {
    console.error(`${LOG_PREFIX} could not apply theme "${baseName}"; using DaisyUI light / dark.`, error);
    useDaisyUiPair();
  }
}
/** Sets the theme JSON by hand (the parsed reply as it is: a list, an object keyed by name or a JSON module). */
export function setCustomThemes(themes?: CustomThemesModule | null): void {
  customThemesSignal.value = unwrapThemesModule(themes);
  isThemeListReadySignal.value = true;
}
/** Configs whose loadTheme already ran (StrictMode mounts twice). */
const loadedConfigs = new WeakSet<UiConfig>();
/** Runs config.loadTheme (a function) once per config. An error is logged and the DaisyUI pair is used. */
export async function loadConfigTheme(config: UiConfig): Promise<void> {
  const loadTheme = config.loadTheme;
  if (!loadTheme) {
    isThemeListReadySignal.value = true;
    return;
  }
  const isLoaded = loadedConfigs.has(config);
  if (typeof loadTheme !== "function" || isLoaded) {
    return;
  }
  loadedConfigs.add(config);
  isThemeListReadySignal.value = false;
  try {
    const themesModule = await loadTheme();
    const isConfigStillActive = uiConfigSignal.peek() === config;
    if (isConfigStillActive) {
      setCustomThemes(themesModule);
    }
  } catch (error) {
    console.error(`${LOG_PREFIX} could not load the theme JSON (config.loadTheme); using DaisyUI light / dark.`, error);
    setCustomThemes([]);
  }
}
/** One value of a loadTheme signal: null = not here yet; anything else replaces the theme JSON. */
function applyThemesFromSignal(config: UiConfig, themesModule: CustomThemesModule | null): void {
  const isConfigActive = uiConfigSignal.peek() === config;
  if (!themesModule || !isConfigActive) {
    return;
  }
  setCustomThemes(themesModule);
}
/** Follows config.loadTheme when it is a signal. Returns the stop function (nothing to stop otherwise). */
export function followConfigTheme(config: UiConfig): () => void {
  const themesSource = config.loadTheme;
  if (!isSignalSource(themesSource)) {
    return stopNothing;
  }
  isThemeListReadySignal.value = false;
  const applyThemes = applyThemesFromSignal.bind(null, config);
  return themesSource.subscribe(applyThemes as (value: unknown) => void);
}
/** Nothing to clean up. */
function stopNothing(): void {
  return;
}
