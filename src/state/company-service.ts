// company-service.ts
// Company / brand details from the backend (config.companyDetails signal, or setCompanyDetails by hand):
//
//   { "data": { "appName": "YourAppName", "companyName": "YourBrandName", "logoUrl": "https://.../logo.png", "logoDarkUrl": "",
//               "faviconUrl": "https://www.w3.org/favicon.ico", "tenant": "local",
//               "locales": [ { "id": "en-US", "lang": "en", "country": "US", "name": "English", "dir": "ltr", "locale": "English", "active": true }, ... ] },
//     "meta": { ... } }
//
//   appName      header / sidebar / login label and the browser tab title
//   companyName  alt text of the logo; read companyDetailsSignal to show it anywhere (a footer, the login page)
//   faviconUrl   <link rel="icon" href="...">
//   logoUrl      the logo on light themes, and on dark themes without logoDarkUrl ("" counts as missing)
//   logoDarkUrl  the logo on dark themes
//   theme        company theme name ("org"): its light + dark theme from the theme JSON (config.theme), else DaisyUI
//   tenant       used as the theme name when "theme" is missing; neither: "default" (readCompanyThemeName)
//   locales      the supported languages (id / name / dir / active ...): setCompanyDetails shows them in the language switchers
// The details are saved in localStorage (COMPANY_DETAILS); readSavedCompanyDetails() reads them.
// A reply may be the object or { data: {...} }. A missing appName shows config.appNameKey; a missing logo shows no logo.

import type { LangSource, LanguageRowType } from "../interfaces/app-types.ts";
import type { CompanyDetails, CompanySource, UiConfig } from "../interfaces/ui-config.ts";
import { AppStorage } from "../utils/app-storage.ts";
import { COMPANY_DETAILS } from "../utils/storage-keys.ts";
import { setLanguages } from "./language-service.ts";
import { companyDetailsSignal } from "./signals.ts";
/** The text fields of CompanyDetails (only text values are kept). */
const COMPANY_FIELDS: Array<keyof CompanyDetails> = ["appName", "companyName", "faviconUrl", "logoUrl", "logoDarkUrl", "theme", "tenant"];
/** true for a plain object (not null, not a list). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  const isObject = typeof value === "object" && value !== null;
  return isObject && !Array.isArray(value);
}
/** The details inside a reply: the object itself, or its "data" object. */
function unwrapCompanyReply(reply: unknown): Record<string, unknown> | null {
  if (!isPlainObject(reply)) {
    return null;
  }
  const data = reply.data;
  return isPlainObject(data) ? data : reply;
}
/** The locales of a reply: rows ({ code, name ... }) and codes ("en-US"); anything else is left out. */
function readLocales(value: unknown): Array<LanguageRowType | string> {
  if (!Array.isArray(value)) {
    return [];
  }
  const locales: Array<LanguageRowType | string> = [];
  for (const item of value) {
    const isCode = typeof item === "string" && item !== "";
    if (isCode || isPlainObject(item)) {
      locales.push(item as LanguageRowType | string);
    }
  }
  return locales;
}
/** Reads the company details from a reply ({...} or { data: {...} }); empty or unknown values are left out. */
export function readCompanyDetails(reply: unknown): CompanyDetails | null {
  const source = unwrapCompanyReply(reply);
  if (!source) {
    return null;
  }
  const details: CompanyDetails = {};
  for (const field of COMPANY_FIELDS) {
    const value = source[field];
    const isText = typeof value === "string" && value !== "";
    if (isText) {
      details[field] = value as never;
    }
  }
  const locales = readLocales(source.locales);
  if (locales.length > 0) {
    details.locales = locales;
  }
  return details;
}
/** Theme name used when the company details have neither "theme" nor "tenant". */
export const DEFAULT_COMPANY_THEME = "default";
/** The company theme name: details.theme, else details.tenant, else "default". */
export function readCompanyThemeName(details: CompanyDetails | null | undefined): string {
  return details?.theme || details?.tenant || DEFAULT_COMPANY_THEME;
}
/** Points <link rel="icon"> at the favicon URL (created when the page has none). */
function writeFavicon(faviconUrl: string): void {
  let iconElement = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
  if (!iconElement) {
    iconElement = document.createElement("link");
    iconElement.rel = "icon";
    document.head.append(iconElement);
  }
  iconElement.href = faviconUrl;
}

/** Writes the favicon and the tab title of the company details (fields that are missing are left alone). */
function applyCompanyToDocument(details: CompanyDetails | null): void {
  const hasDocument = typeof document !== "undefined";
  if (!hasDocument || !details) {
    return;
  }
  if (details.faviconUrl) {
    writeFavicon(details.faviconUrl);
  }
  if (details.appName) {
    document.title = details.appName;
  }
}

/** The locales as a language list: a code becomes { code }. */
function toLanguageRows(locales: Array<LanguageRowType | string>): LangSource {
  const rows: LanguageRowType[] = [];
  for (const locale of locales) {
    rows.push(typeof locale === "string" ? { code: locale } : locale);
  }
  return rows;
}
/**
 * Sets the company details (the backend reply as it is: {...} or { data: {...} }); null = none yet.
 * The brand (logo, app name) updates at once; faviconUrl and appName also go to the browser tab. Details with fields are
 * saved in localStorage (COMPANY_DETAILS) for the microfrontends, and their "locales" become the language list.
 */
export function setCompanyDetails(reply: CompanySource | unknown): void {
  const details = readCompanyDetails(reply);
  companyDetailsSignal.value = details;
  applyCompanyToDocument(details);
  const hasFields = details !== null && Object.keys(details).length > 0;
  if (!hasFields) {
    return;
  }
  AppStorage.setData(COMPANY_DETAILS, details);
  if (details.locales) {
    const languageRows = toLanguageRows(details.locales);
    setLanguages(languageRows);
  }
}
/**
 * The company details saved by the last setCompanyDetails (localStorage COMPANY_DETAILS), or null when none are saved.
 * A microfrontend uses them instead of calling the API:  const saved = readSavedCompanyDetails();
 */
export function readSavedCompanyDetails(): CompanyDetails | null {
  const saved = AppStorage.getData(COMPANY_DETAILS);
  const details = readCompanyDetails(saved);
  const hasFields = details !== null && Object.keys(details).length > 0;
  return hasFields ? details : null;
}
/** true while the company details have not arrived yet (config.companyDetails is still null). */
export function isCompanyPending(details: CompanyDetails | null): boolean {
  return !details;
}
/**
 * The app label: company appName, else config.appNameKey (shown with t()).
 * "" while the company details have not arrived yet (so the app key does not flash before the real name).
 */
export function readAppNameLabel(config: UiConfig, details: CompanyDetails | null): string {
  if (details?.appName) {
    return details.appName;
  }
  if (isCompanyPending(details)) {
    return "";
  }
  return config.appNameKey;
}
