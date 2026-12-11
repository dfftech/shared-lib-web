// theme-switcher.tsx
// One button that switches between the light and the dark theme (the company theme pair, else DaisyUI light / dark).
import { useUi } from "../context/use-ui.ts";
import { toggleTheme } from "../theme/theme-service.ts";
import { TypeIcon } from "../types/type.icon.ts";
export function ThemeSwitcher() {
  const { isDarkTheme, t } = useUi();
  // The button shows what a click switches to.
  const nextModeText = isDarkTheme ? t("ui.light") : t("ui.dark");
  const themeText = t("ui.theme");
  const label = `${themeText}: ${nextModeText}`;
  return (
    <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={label} title={label} onClick={toggleTheme}>
      <TypeIcon name={isDarkTheme ? "Sun" : "Moon"} size={16} />
    </button>
  );
}
