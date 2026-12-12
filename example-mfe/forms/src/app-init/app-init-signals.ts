// app-init-signals.ts
// The inputs of the provider, as signals (config.ts passes them on):
//   companyDetails: companySignal, supportLanguages: supportLangSignal, theme: themesSignal
// null = not here yet; a reply = shown at once. They are filled by app-init.service.ts.
// This file imports nothing else, so config.ts can import it safely.
import { signal } from "@preact/signals-react";
import type { CompanySource, LangSource, CustomThemesModule } from "shared-lib-web";

/** The supported languages: the "locales" of the company details (set by loadCompany, no separate call); null until then. */
export const supportLangSignal = signal<LangSource | null>(null);

/** The theme JSON (sor /content-load?query=theme.<company theme>): light / dark of the company theme by isDark; null until loaded. */
export const themesSignal = signal<CustomThemesModule | null>(null);
/** The company details (sor /company-details, shared with the shell: one request per page): its "theme" picks the
 * light / dark pair. null until loaded. */
export const companySignal = signal<CompanySource | null>(null);
