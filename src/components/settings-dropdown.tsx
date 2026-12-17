// settings-dropdown.tsx
// One row of the settings dialog: an icon and a label on the start side, a rounded dropdown on the end side that shows
// the chosen option and opens the list of options. Used for the branch, language, theme, layout and navigation choices.
//
//   <SettingsDropdown icon="Languages" label={t("ui.language")} options={languageOptions} onSelect={handleSettingsLanguageSelect} />
import { useCallback, useLayoutEffect, useRef, useState, type MouseEventHandler, type ReactElement, type ReactNode } from "react";
import { readCurrentColors } from "../theme/theme-colors.ts";
import { TypeIcon, type IconName } from "../types/type.icon.ts";
import { blurActiveElement } from "../types/type.dropdown.tsx";

const DROPDOWN_GAP_PX = 8;
const OPTION_ROW_HEIGHT_PX = 36;
const MENU_PADDING_PX = 18;
const MENU_MAX_HEIGHT_PX = 240;

/** Estimated menu height before the DaisyUI dropdown is opened and measured in layout. */
function estimateMenuHeight(optionCount: number): number {
  const rawHeight = optionCount * OPTION_ROW_HEIGHT_PX + MENU_PADDING_PX;
  return Math.min(rawHeight, MENU_MAX_HEIGHT_PX);
}

/** True when an element clips or scrolls vertical overflow. */
function isVerticalClipStyle(overflowY: string): boolean {
  return overflowY === "auto" || overflowY === "scroll" || overflowY === "hidden" || overflowY === "clip";
}

/** Visible vertical bounds for the dropdown: viewport intersected with any clipping/scrolling ancestor (e.g. modal-box). */
function readVerticalBounds(element: HTMLElement): { top: number; bottom: number } {
  const docElement = document.documentElement;
  const viewportHeight = docElement?.clientHeight || window.innerHeight;
  let top = 0;
  let bottom = viewportHeight;
  let parent = element.parentElement;
  while (parent && parent !== document.documentElement && parent !== document.body) {
    const style = window.getComputedStyle(parent);
    if (isVerticalClipStyle(style.overflowY)) {
      const rect = parent.getBoundingClientRect();
      if (rect.height > 0) {
        top = Math.max(top, rect.top);
        bottom = Math.min(bottom, rect.bottom);
      }
    }
    parent = parent.parentElement;
  }
  return { top, bottom };
}

/** Reads the rendered menu height when visible, else falls back to an estimate from the option count. */
function readMenuHeight(menuElement: HTMLUListElement | null, optionCount: number): number {
  if (menuElement) {
    if (menuElement.offsetHeight > 0) {
      return menuElement.offsetHeight;
    }
    const menuRect = menuElement.getBoundingClientRect();
    if (menuRect.height > 0) {
      return menuRect.height;
    }
  }
  return estimateMenuHeight(optionCount);
}

/** True when there is not enough space below the trigger and more space exists above it. */
export function shouldOpenDropdownTop(triggerElement: HTMLElement | null, menuElement: HTMLUListElement | null, optionCount: number): boolean {
  if (!triggerElement) {
    return false;
  }
  const triggerRect = triggerElement.getBoundingClientRect();
  const bounds = readVerticalBounds(triggerElement);
  const menuHeight = readMenuHeight(menuElement, optionCount);
  const neededHeight = menuHeight + DROPDOWN_GAP_PX;
  const spaceBelow = bounds.bottom - triggerRect.bottom;
  const spaceAbove = triggerRect.top - bounds.top;
  return spaceBelow < neededHeight && spaceAbove > spaceBelow;
}
/** One option of a settings dropdown. The value goes to data-value; read it with readDataValue(event). */
export interface SettingsDropdownOption {
  value: string;
  label: string;
  isActive: boolean;
  isDisabled?: boolean;
  /** Small preview shown before the label (for example the theme colour dots). */
  preview?: ReactNode;
}
export interface SettingsDropdownProps {
  icon: IconName;
  /** Row label (already translated). */
  label: string;
  options: SettingsDropdownOption[];
  onSelect: MouseEventHandler<HTMLButtonElement>;
}
/** The chosen option, or the first one when none is marked active. */
export function findActiveOption(options: SettingsDropdownOption[]): SettingsDropdownOption | undefined {
  for (const option of options) {
    if (option.isActive) {
      return option;
    }
  }
  return options[0];
}
/** Builds one list entry per option. */
function buildOptionItems(options: SettingsDropdownOption[], onSelect: MouseEventHandler<HTMLButtonElement>): ReactElement[] {
  const items: ReactElement[] = [];
  for (const option of options) {
    const item = (
      <li key={option.value} className={option.isDisabled ? "menu-disabled" : undefined}>
        <button
          type="button"
          className={option.isActive ? "menu-active" : undefined}
          aria-current={option.isActive}
          disabled={option.isDisabled}
          data-value={option.value}
          onClick={onSelect}
          onMouseUp={blurActiveElement}
        >
          {option.preview}
          <span className="truncate">{option.label}</span>
        </button>
      </li>
    );
    items.push(item);
  }
  return items;
}
export function SettingsDropdown(props: SettingsDropdownProps) {
  const { icon, label, options, onSelect } = props;
  const colors = readCurrentColors();
  const activeOption = findActiveOption(options);
  const items = buildOptionItems(options, onSelect);
  const activeLabel = activeOption?.label ?? label;
  const [isTop, setIsTop] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const nextIsTop = shouldOpenDropdownTop(triggerRef.current, menuRef.current, options.length);
    setIsTop(nextIsTop);
  }, [options.length]);

  const handleTriggerOpen = useCallback(() => {
    const nextIsTop = shouldOpenDropdownTop(triggerRef.current, menuRef.current, options.length);
    setIsTop(nextIsTop);
  }, [options.length]);

  const dropdownClassName = isTop ? "dropdown dropdown-end dropdown-top" : "dropdown dropdown-end";
  const menuGapClass = isTop ? "mb-2" : "mt-2";

  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-3 text-sm font-medium">
        <TypeIcon name={icon} size={18} className="shrink-0 opacity-70" />
        <span className="truncate">{label}</span>
      </span>
      <div className={dropdownClassName}>
        <div
          ref={triggerRef}
          tabIndex={0}
          role="button"
          className="flex h-9 w-44 items-center gap-2 rounded-full border border-base-300 bg-base-100 px-3 text-sm"
          aria-label={`${label}: ${activeLabel}`}
          aria-haspopup="listbox"
          onFocus={handleTriggerOpen}
          onClick={handleTriggerOpen}
        >
          {activeOption?.preview}
          <span className="min-w-0 flex-1 truncate">{activeLabel}</span>
          <TypeIcon name="ChevronDown" size={14} className="shrink-0 opacity-60" />
        </div>
        <ul
          ref={menuRef}
          tabIndex={0}
          className={`dropdown-content menu z-50 ${menuGapClass} max-h-60 w-56 flex-nowrap overflow-y-auto rounded-box border border-base-300 bg-base-100 p-2 shadow-lg ${colors.menuSelected}`}
        >
          {items}
        </ul>
      </div>
    </div>
  );
}
