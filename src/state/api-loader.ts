// api-loader.ts
// Follows the signals of the config (config.companyDetails, supportLanguages, branches, menuNavigation) and applies every
// new value at once. The library never calls the backend: the app fills the signals (null = not here yet).
//
//   companyDetails    -> setCompanyDetails(reply)                         (every app type)
//   supportLanguages  -> setLanguages(reply)                              (every app type)
//   branches          -> setBranches(reply)                               (not for type "mfe")
//   menuNavigation    -> menu skeleton on null, else setMenu(reply)       (not for type "mfe")
//
// Type "mfe" follows only companyDetails and supportLanguages (the shell owns the rest); its menu is empty.
import { effect } from "@preact/signals-react";
import type { ConfigSignal } from "../interfaces/ui-config.ts";
import { isSignalSource } from "../utils/signal-source.ts";
import { registerBranches } from "./branch-service.ts";
import { setCompanyDetails } from "./company-service.ts";
import { registerLanguages } from "./language-service.ts";
import { registerMenu, setMenu } from "./menu-service.ts";
import { appTypeSignal, uiConfigSignal } from "./signals.ts";
/** Applies one value of a config signal (company details, menu, languages or branches). */
type SignalValueApplier = (value: never) => void;
/** Reads a config signal (so the effect follows it) and applies its value. */
function applySignalValue(sourceSignal: ConfigSignal, applyValue: SignalValueApplier): void {
  const value = sourceSignal.value;
  applyValue(value as never);
}
/** Follows a config signal; returns the stop function (or undefined when the value is not a signal). */
function followSignalSource(source: ConfigSignal | undefined, applyValue: SignalValueApplier): (() => void) | undefined {
  if (!isSignalSource(source)) {
    return undefined;
  }
  const applySource = applySignalValue.bind(null, source, applyValue);
  return effect(applySource);
}
/** Stops every running follower. */
function stopAll(stoppers: Array<(() => void) | undefined>): void {
  for (const stop of stoppers) {
    stop?.();
  }
}
/** Nothing to clean up. */
function stopNothing(): void {
  return;
}
/**
 * Starts following the config signals. Called once by SharedWebUiProvider (layout effect); returns the cleanup.
 * Type "mfe": only companyDetails and supportLanguages, and an empty menu (no skeleton; the shell shows the menu).
 */
export function startApiLoading(): () => void {
  const config = uiConfigSignal.peek();
  if (!config) {
    return stopNothing;
  }
  const stopLanguages = followSignalSource(config.supportLanguages, registerLanguages);
  const stopCompany = followSignalSource(config.companyDetails, setCompanyDetails);
  const appType = appTypeSignal.peek();
  if (appType === "mfe") {
    setMenu([]);
    return stopAll.bind(null, [stopLanguages, stopCompany]);
  }
  const stopBranches = followSignalSource(config.branches, registerBranches);
  const stopMenu = followSignalSource(config.menuNavigation, registerMenu);
  return stopAll.bind(null, [stopLanguages, stopCompany, stopBranches, stopMenu]);
}
