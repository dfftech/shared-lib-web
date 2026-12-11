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
// The applied pair is saved in localStorage (THEME_DATA) when it changes and shown at once on the next load, until
// the company details and the fresh JSON arrive. No company theme: the DaisyUI "light" / "dark". Any failure (loader error, missing light or dark entry, bad name)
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
import { AppStorage } from "../utils/app-storage.ts";
import { THEME_DATA } from "../utils/storage-keys.ts";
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
/**
 * localStorage THEME_DATA holds the two entries of the applied pair exactly as the theme JSON sent them (same array:
 * order and fields kept):
 *   [{ "name": "org-dark", "isDark": true, "variables": {...} }, { "name": "org-light", "isDark": false, "variables": {...} }]
 * readSavedThemePair adds the theme name worked out from the entry names ("org-dark" + "org-light" -> "org").
 */
interface SavedThemePair {
  /** The theme name: the common start of the two entry names ("org"). */
  name: string;
  /** The saved array, as received. */
  themes: CustomTheme[];
}
/** Theme name used for a saved pair whose entry names have no usable common start. */
const SAVED_PAIR_NAME = "saved";
/** The common start of the entry names, without a trailing "-": "org-dark" + "org-light" -> "org"; "org" + "org" -> "org". */
function readPairName(pair: ThemePair): string {
  const lightName = pair.light.name ?? "";
  const darkName = pair.dark.name ?? "";
  let length = 0;
  while (length < lightName.length && lightName[length] === darkName[length]) {
    length += 1;
  }
  const commonStart = lightName.slice(0, length);
  const name = commonStart.replace(/-+$/, "");
  return SAFE_NAME.test(name) ? name : SAVED_PAIR_NAME;
}
/** true for a theme entry with a variables object. */
function isThemeEntry(value: unknown): value is CustomTheme {
  return isPlainObject(value) && isPlainObject(value.variables);
}
/** Light and dark of the saved entries, by isDark (no log); null when one is missing. */
function splitSavedThemes(themes: CustomTheme[]): ThemePair | null {
  let light: CustomTheme | undefined;
  let dark: CustomTheme | undefined;
  for (const theme of themes) {
    if (theme.isDark === true) {
      dark = dark ?? theme;
    } else {
      light = light ?? theme;
    }
  }
  return light && dark ? { light: light, dark: dark } : null;
}
/** The pair saved in localStorage (THEME_DATA) with its theme name, or null when none (or not usable) is saved. */
function readSavedThemePair(): SavedThemePair | null {
  const saved = AppStorage.getData(THEME_DATA);
  if (!Array.isArray(saved)) {
    return null;
  }
  const themes = saved.filter(isThemeEntry);
  const pair = splitSavedThemes(themes);
  if (!pair) {
    return null;
  }
  const name = readPairName(pair);
  return { name: name, themes: saved as CustomTheme[] };
}
/**
 * The theme JSON entries of the company pair in use, the same array as received (light + dark, same order and fields),
 * from localStorage THEME_DATA. null when there is none (DaisyUI light / dark is shown).
 *   const themes = readThemePair();   // [{ name: "org-dark", isDark: true, variables }, { name: "org-light", ... }] | null
 */
export function readThemePair(): CustomTheme[] | null {
  const saved = readSavedThemePair();
  return saved ? saved.themes : null;
}
/** Saves the two entries (the array as received) in localStorage THEME_DATA, every time a pair is applied. */
function saveThemePair(themes: CustomTheme[]): void {
  AppStorage.setData(THEME_DATA, themes);
}
/** Writes the CSS of the pair as "<name>-light" / "<name>-dark" and switches <html data-theme> to it. */
function showThemePair(saved: SavedThemePair): void {
  const pair = splitSavedThemes(saved.themes);
  if (!pair) {
    useDaisyUiPair();
    return;
  }
  const names: ThemePairNames = { light: `${saved.name}-light`, dark: `${saved.name}-dark` };
  const lightCss = buildCustomThemeCss({ ...pair.light, isDark: false }, names.light);
  const darkCss = buildCustomThemeCss({ ...pair.dark, isDark: true }, names.dark);
  writeThemeStyle(`${lightCss}\n\n${darkCss}`);
  themePairSignal.value = names;
}
/** Uses the DaisyUI light / dark (removes the custom CSS). */
function useDaisyUiPair(): void {
  writeThemeStyle("");
  themePairSignal.value = DAISYUI_THEME_PAIR;
}
/** The final answer is DaisyUI (no company theme, not found, an error): also forgets the saved pair. */
function rollBackToDaisyUi(): void {
  AppStorage.removeData(THEME_DATA);
  useDaisyUiPair();
}
/** Still loading (company details or theme JSON): the saved pair meanwhile, else DaisyUI. */
function showSavedPairWhileLoading(): void {
  const saved = readSavedThemePair();
  if (saved) {
    showThemePair(saved);
    return;
  }
  useDaisyUiPair();
}
/**
 * Load time (ThemeProvider, before the first paint): reads the pair saved in localStorage THEME_DATA and shows it
 * (CSS + <html data-theme>). Returns true when a saved pair was set; false (nothing changed) when none is saved.
 * The company details and the fresh theme JSON then replace it (applyThemePair).
 */
export function applySavedThemePair(): boolean {
  const saved = readSavedThemePair();
  if (!saved) {
    return false;
  }
  showThemePair(saved);
  return true;
}
/** The entries of the pair, in the order of the theme JSON (the objects as they came). */
function keepPairThemes(themes: CustomTheme[], pair: ThemePair): CustomTheme[] {
  const pairThemes: CustomTheme[] = [];
  for (const theme of themes) {
    if (theme === pair.light || theme === pair.dark) {
      pairThemes.push(theme);
    }
  }
  return pairThemes;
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
    // No company details (yet): the pair saved last time, else DaisyUI.
    showSavedPairWhileLoading();
    return;
  }
  const rawName = readCompanyThemeName(details);
  const trimmedName = rawName.trim();
  const baseName = trimmedName.toLowerCase();
  const hasNamedTheme = Boolean(details.theme || details.tenant);
  if (!SAFE_NAME.test(baseName)) {
    console.error(`${LOG_PREFIX} company theme "${baseName}" is not a valid theme name; using DaisyUI light / dark.`);
    rollBackToDaisyUi();
    return;
  }
  if (!isReady) {
    // The theme JSON is still loading: the pair saved last time meanwhile, else DaisyUI; no error yet.
    showSavedPairWhileLoading();
    return;
  }
  if (!hasNamedTheme && themes.length === 0) {
    // Neither theme nor tenant, and no theme JSON: DaisyUI without an error.
    rollBackToDaisyUi();
    return;
  }
  try {
    const pair = findThemePair(themes, baseName);
    if (!pair) {
      rollBackToDaisyUi();
      return;
    }
    // The two entries as they are in the theme JSON (same order, same fields).
    const pairThemes = keepPairThemes(themes, pair);
    const saved: SavedThemePair = { name: baseName, themes: pairThemes };
    showThemePair(saved);
    // The pair is saved (localStorage THEME_DATA) and shown at once on the next load.
    saveThemePair(pairThemes);
  } catch (error) {
    console.error(`${LOG_PREFIX} could not apply theme "${baseName}"; using DaisyUI light / dark.`, error);
    rollBackToDaisyUi();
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
