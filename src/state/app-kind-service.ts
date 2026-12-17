// app-kind-service.ts
// One app can serve several apps (admin web, client web ...). The "tenant" of the company details decides which one:
//   tenant = adminTenant (config.adminTenant, default "core")  -> app kind "admin"
//   any other tenant                                           -> the tenant value itself ("dealer", "acme" ...)
// null = the company details have not arrived yet. Test it with isAdminKind(): admin, or not admin (a client).
//
//   appKindSignal.value               // "admin" | "<tenant>" | null (re-renders components)
//   readAppKind()                     // the same, once
//   isAdminKind(appKindSignal.value)  // true for the admin app
//   readSavedAppKind()                // for a microfrontend: the saved kind ("" = not known yet)
//
// SharedWebUiProvider (types "spa" and "shell") saves the kind in localStorage (APP_KIND) once it is known, so the
// microfrontends, which can not read the shell's signals, can read it.
import { computed, effect } from "@preact/signals-react";
import { ConstValue } from "dff-util";
import { AppStorage } from "../utils/app-storage.ts";
import { APP_KIND } from "../utils/storage-keys.ts";
import { readCompanyDetails } from "./company-service.ts";
import { appTypeSignal, companyDetailsSignal, uiConfigSignal } from "./signals.ts";
/** The app kind of the admin tenant. */
export const ADMIN_APP_KIND = "admin";
/** The admin tenant when config.adminTenant is missing. */
export const DEFAULT_ADMIN_TENANT = "core";
/** The tenant of the company details, trimmed ("" when missing). */
function readTenant(): string {
  const company = companyDetailsSignal.value;
  const details = readCompanyDetails(company);
  const tenant = details?.tenant ?? ConstValue.EMPTY;
  return tenant.trim();
}
/** The admin tenant in lower case: config.adminTenant, else "core". */
function readAdminTenant(): string {
  const config = uiConfigSignal.value;
  const adminTenant = config?.adminTenant || DEFAULT_ADMIN_TENANT;
  const trimmedTenant = adminTenant.trim();
  return trimmedTenant.toLowerCase();
}
/**
 * The app kind: "admin" for the admin tenant, else the tenant value ("" when the details have no tenant).
 * null while the company details have not arrived yet.
 */
export function readAppKind(): string | null {
  const company = companyDetailsSignal.value;
  if (company === null) {
    return null;
  }
  const tenant = readTenant();
  const lowerTenant = tenant.toLowerCase();
  const adminTenant = readAdminTenant();
  return lowerTenant === adminTenant ? ADMIN_APP_KIND : tenant;
}
/** The app kind as a signal: "admin" | "<tenant>" | null (company details not loaded). */
export const appKindSignal = computed(readAppKind);
/** true for the admin app. */
export function isAdminKind(appKind: string | null): boolean {
  return appKind === ADMIN_APP_KIND;
}
/** The app kind saved in localStorage (APP_KIND), "" when not saved yet. For microfrontends. */
export function readSavedAppKind(): string {
  return AppStorage.getText(APP_KIND);
}
/** Saves the app kind once it is known (and when it changed). */
export function saveAppKind(): void {
  const appKind = appKindSignal.value;
  if (!appKind) {
    return;
  }
  const savedKind = readSavedAppKind();
  if (savedKind !== appKind) {
    AppStorage.setData(APP_KIND, appKind);
  }
}
/**
 * Starts saving the app kind (called by SharedWebUiProvider; not for type "mfe", the shell saves it).
 * Returns the stop function.
 */
export function startAppKindSync(): () => void {
  const isMfe = appTypeSignal.peek() === "mfe";
  if (isMfe) {
    return stopNothing;
  }
  return effect(saveAppKind);
}
function stopNothing(): void {
  // type "mfe": nothing was started.
}
