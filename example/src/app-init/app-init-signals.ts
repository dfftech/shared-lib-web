// app-init-signals.ts
// The inputs of the provider, as signals (config.ts passes them on):
//   branches: branchSignal, menuNavigation: navSignal
// null = not here yet (branches: no switcher, menu: skeleton); a reply = shown at once.
// They are filled by app-init.service.ts. This file imports nothing else, so config.ts can import it safely.
import { signal } from "@preact/signals-react";
import type { CompanySource, LangSource, CustomThemesModule, BranchSource, MenuSource } from "shared-lib-web";


/** The branches of the signed-in user (backend reply). */
export const branchSignal = signal<BranchSource | null>(null);

/** The menu of the signed-in user (backend reply). */
export const navSignal = signal<MenuSource | null>(null);

/** The supported languages: the "locales" of the company details (set by loadCompany, no separate call); null until then. */
export const supportLangSignal = signal<LangSource | null>(null);

/** The theme JSON (sor /content-load?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);

/** The company details (backend reply: appName, companyName, faviconUrl, logoUrl): null until it arrives. */
export const companySignal = signal<CompanySource | null>(null);
