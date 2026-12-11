// ui-context.ts
// Shape of the value returned by useUi().

import type { Direction, LanguageOption, Theme, ThemeMode, UiConfig } from "./ui-config.ts";

/** Values that can be put into a translated text: t("hello", { name: "Asha" }) with "Hello {{name}}". */
export type TranslateParams = Record<string, string | number>;

/** The translate function. Returns the key itself when no text is found. */
export type TranslateFunction = (key: string, params?: TranslateParams) => string;

/** Everything useUi() gives you. */
export interface UiContextValue {
  /** The config passed to <SharedWebUiProvider>. */
  config: UiConfig;
  /** Current language code, for example "en". */
  locale: string;
  /** Current data-theme: the light or dark theme of the company pair ("org-dark"), or DaisyUI "light" / "dark". */
  theme: Theme;
  /** "light" or "dark" (what the user picked). */
  themeMode: ThemeMode;
  /** true in dark mode. */
  isDarkTheme: boolean;
  /** Current text direction. */
  direction: Direction;
  /** true when the current locale file has been loaded. */
  isReady: boolean;
  /** Languages from the config. */
  languages: LanguageOption[];
  /** Translate a key. */
  t: TranslateFunction;
  /** Switch language (loads the locale file, sets lang/dir, saves to localStorage). */
  changeLanguage: (languageCode: string) => Promise<void>;
  /** Switch to "light" or "dark" (sets data-theme, saves to localStorage). */
  changeTheme: (mode: ThemeMode) => void;
  /** Light <-> dark. */
  toggleTheme: () => void;
}

/** What is stored in the React context: only the config. Live values come from signals. */
export interface UiContextState {
  config: UiConfig;
}
