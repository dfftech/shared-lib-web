// app-ready-service.ts
// Holds the app until everything it needs before the pages may load is there.
// What that is depends on the app: a selected store, a loaded profile, accepted terms ...
// Each need registers one condition; isAppReadySignal is true when ALL of them are true.
//
//   registerAppReady("store", readIsStoreSelected);     // a function that reads signals (tracked), or a signal
//   registerAppReady("profile", profileLoadedSignal);
//   isAppReadySignal.value                              // false until both are true (true when nothing is registered)
//   unregisterAppReady("store");
//
// The shell keeps its pages (MFEs) unmounted while isAppReadySignal is false, so no page calls the API too early.
import { computed, signal } from "@preact/signals-react";
import type { ValueSignal } from "../interfaces/ui-config.ts";
/** A condition: a function that returns true when ready (signals read inside are tracked), or a boolean signal. */
export type AppReadyCondition = (() => boolean) | ValueSignal<boolean>;
/** The registered conditions by name. */
const conditionsSignal = signal<Record<string, AppReadyCondition>>({});
/** Adds (or replaces) a condition that must be true before the app is ready. */
export function registerAppReady(name: string, condition: AppReadyCondition): void {
  const conditions = { ...conditionsSignal.peek() };
  conditions[name] = condition;
  conditionsSignal.value = conditions;
}
/** Removes a condition. */
export function unregisterAppReady(name: string): void {
  const conditions = { ...conditionsSignal.peek() };
  delete conditions[name];
  conditionsSignal.value = conditions;
}
/** The names of the registered conditions that are not true yet (to see what holds the app). */
export function readAppReadyPending(): string[] {
  const conditions = conditionsSignal.value;
  const pending: string[] = [];
  for (const name of Object.keys(conditions)) {
    const condition = conditions[name];
    const isReady = typeof condition === "function" ? condition() : condition.value;
    if (!isReady) {
      pending.push(name);
    }
  }
  return pending;
}
function readIsAppReady(): boolean {
  const pending = readAppReadyPending();
  return pending.length === 0;
}
/** true when every registered condition is true (and when none is registered). */
export const isAppReadySignal = computed(readIsAppReady);
