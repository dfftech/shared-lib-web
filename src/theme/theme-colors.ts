// theme-colors.ts
// The colour roles of the library components, set with config.colors (each one a DaisyUI theme colour):
//
//   colors: { action: "secondary", selected: "accent", heading: "primary" }   // these are the defaults
//
//   action    buttons, links and clickable icons
//   selected  the selected (current page) entry of a menu, and the chosen option of a settings group
//   heading   page titles, dialog titles and section headings
//
// Allowed colours: "primary" | "secondary" | "accent" | "base" | "neutral" | "success" | "error" | "warning" | "info".
// Tailwind only keeps classes written out completely, so every class below is a full literal string.
import type { ColorConfig, ThemeColor, UiConfig } from "../interfaces/ui-config.ts";
import { uiConfigSignal } from "../state/signals.ts";
/** The colour of every role when config.colors does not set it. */
export const DEFAULT_COLORS: Required<ColorConfig> = { action: "secondary", selected: "accent", heading: "primary" };
/** The ready-to-use classes of the three roles. */
export interface ColorClasses {
  /** A DaisyUI button colour, for example "btn-secondary". */
  button: string;
  /** Text colour of links, clickable icons and ghost icon buttons, for example "text-secondary". */
  actionText: string;
  /** Put on a DaisyUI `menu` list: its selected entry (menu-active) gets the selected colour. */
  menuSelected: string;
  /** Background + text of a selected entry that is not in a `menu` list (the mega menu bar and cards). */
  selectedSurface: string;
  /** A button in the selected state (the chosen option of a settings group). */
  selectedButton: string;
  /** Text colour of headings, for example "text-primary". */
  heading: string;
}
const BUTTON_CLASSES: Record<ThemeColor, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  accent: "btn-accent",
  base: "border-base-300 bg-base-200 text-base-content hover:bg-base-300",
  neutral: "btn-neutral",
  success: "btn-success",
  error: "btn-error",
  warning: "btn-warning",
  info: "btn-info",
};
const TEXT_CLASSES: Record<ThemeColor, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  accent: "text-accent",
  base: "text-base-content",
  neutral: "text-neutral",
  success: "text-success",
  error: "text-error",
  warning: "text-warning",
  info: "text-info",
};
const MENU_SELECTED_CLASSES: Record<ThemeColor, string> = {
  primary: "[--menu-active-bg:var(--color-primary)] [--menu-active-fg:var(--color-primary-content)]",
  secondary: "[--menu-active-bg:var(--color-secondary)] [--menu-active-fg:var(--color-secondary-content)]",
  accent: "[--menu-active-bg:var(--color-accent)] [--menu-active-fg:var(--color-accent-content)]",
  base: "[--menu-active-bg:var(--color-base-300)] [--menu-active-fg:var(--color-base-content)]",
  neutral: "[--menu-active-bg:var(--color-neutral)] [--menu-active-fg:var(--color-neutral-content)]",
  success: "[--menu-active-bg:var(--color-success)] [--menu-active-fg:var(--color-success-content)]",
  error: "[--menu-active-bg:var(--color-error)] [--menu-active-fg:var(--color-error-content)]",
  warning: "[--menu-active-bg:var(--color-warning)] [--menu-active-fg:var(--color-warning-content)]",
  info: "[--menu-active-bg:var(--color-info)] [--menu-active-fg:var(--color-info-content)]",
};
const SELECTED_SURFACE_CLASSES: Record<ThemeColor, string> = {
  primary: "bg-primary text-primary-content",
  secondary: "bg-secondary text-secondary-content",
  accent: "bg-accent text-accent-content",
  base: "bg-base-300 text-base-content",
  neutral: "bg-neutral text-neutral-content",
  success: "bg-success text-success-content",
  error: "bg-error text-error-content",
  warning: "bg-warning text-warning-content",
  info: "bg-info text-info-content",
};
const SELECTED_BUTTON_CLASSES: Record<ThemeColor, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  accent: "btn-accent",
  base: "border-base-300 bg-base-300 text-base-content",
  neutral: "btn-neutral",
  success: "btn-success",
  error: "btn-error",
  warning: "btn-warning",
  info: "btn-info",
};
/** Text colour class of one colour name, for example "text-error". */
export function readTextColorClass(color: ThemeColor): string {
  return TEXT_CLASSES[color];
}
/** true when the value is one of the allowed colour names (a wrong value from JavaScript falls back to the default). */
function isThemeColor(value: unknown): value is ThemeColor {
  return typeof value === "string" && Object.hasOwn(TEXT_CLASSES, value);
}
/** One role: the configured colour, else the default. */
function pickColor(value: ThemeColor | undefined, fallback: ThemeColor): ThemeColor {
  return isThemeColor(value) ? value : fallback;
}
/** The classes of the three colour roles of a config (config.colors, else the defaults). */
export function readColors(config?: UiConfig | null): ColorClasses {
  const colors = config?.colors;
  const action = pickColor(colors?.action, DEFAULT_COLORS.action);
  const selected = pickColor(colors?.selected, DEFAULT_COLORS.selected);
  const heading = pickColor(colors?.heading, DEFAULT_COLORS.heading);
  return {
    button: BUTTON_CLASSES[action],
    actionText: TEXT_CLASSES[action],
    menuSelected: MENU_SELECTED_CLASSES[selected],
    selectedSurface: SELECTED_SURFACE_CLASSES[selected],
    selectedButton: SELECTED_BUTTON_CLASSES[selected],
    heading: TEXT_CLASSES[heading],
  };
}
/** The classes of the colour roles of the registered config (no hook: the config does not change while the app runs). */
export function readCurrentColors(): ColorClasses {
  const config = uiConfigSignal.peek();
  return readColors(config);
}
