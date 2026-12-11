// app-init-signals.ts
// The inputs of the provider, as signals (config.ts passes them on):
//   loadSupportLanguages: supportLangSignal, loadMenuNavigation: navSignal
// null = not here yet (languages: no list, menu: skeleton); a reply = shown at once. Filled by app-init.service.ts.
// This file imports nothing else of the app, so config.ts can import it safely.
import { signal } from "@preact/signals-react";
import type { CompanySource, CustomThemesModule, LocaleBundle, LangSource, MenuSource } from "shared-lib-web";

/** The supported languages (backend reply). One language here, so no language switcher is shown. */
export const supportLangSignal = signal<LangSource | null>(null);

/** The menu of the signed-in user (backend reply). */
export const navSignal = signal<MenuSource | null>(null);

/** The texts per language ({ "en-US": {...} }): the library asks for codes, app-init.service.ts loads them. */
export const localeSignal = signal<LocaleBundle | null>(null);

/** The theme JSON (sor /content-load?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);

/** The company details (backend reply: appName, companyName, faviconUrl, logoUrl): null until it arrives. */
export const companySignal = signal<CompanySource | null>(null);
