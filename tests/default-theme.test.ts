// default-theme.test.ts — the first-visit mode (browser preference) and the saved light / dark mode.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { AppStorage, setAppConfig, THEME } from "../src/index.ts";
import { changeTheme, readDefaultThemeMode, readInitialThemeMode, toggleTheme } from "../src/theme/theme-service.ts";
import { themeModeSignal } from "../src/state/signals.ts";
import { emptyCompanyDetails } from "./company-signal.ts";
const originalMatchMedia = window.matchMedia;
function fakeMatchMedia(isDark: boolean): typeof window.matchMedia {
  function matchMedia(query: string): MediaQueryList {
    const isDarkQuery = query.includes("dark");
    return { matches: isDark && isDarkQuery, media: query } as MediaQueryList;
  }
  return matchMedia;
}
describe("default theme", () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    AppStorage.removeData(THEME);
  });
  it("is dark when the browser prefers dark", () => {
    window.matchMedia = fakeMatchMedia(true);
    expect(readDefaultThemeMode()).toBe("dark");
  });
  it("is light when the browser prefers light", () => {
    window.matchMedia = fakeMatchMedia(false);
    expect(readDefaultThemeMode()).toBe("light");
  });
  it("is light when the browser preference is unknown (no matchMedia)", () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(readDefaultThemeMode()).toBe("light");
  });
  it("uses the saved mode; an old theme name falls back to the default (and is replaced)", () => {
    setAppConfig({ appNameKey: "THEMEMODE", companyDetails: emptyCompanyDetails });
    window.matchMedia = fakeMatchMedia(false);
    AppStorage.setData(THEME, "dark");
    expect(readInitialThemeMode()).toBe("dark");
    AppStorage.setData(THEME, "dracula");
    expect(readInitialThemeMode()).toBe("light");
    expect(AppStorage.getText(THEME)).toBe("light");
  });
  it("changeTheme accepts only light / dark; toggleTheme switches", () => {
    setAppConfig({ appNameKey: "THEMEMODE", companyDetails: emptyCompanyDetails });
    changeTheme("dark");
    expect(themeModeSignal.value).toBe("dark");
    changeTheme("dracula");
    expect(themeModeSignal.value).toBe("dark");
    toggleTheme();
    expect(themeModeSignal.value).toBe("light");
    expect(AppStorage.getText(THEME)).toBe("light");
  });
});
