// custom-themes.test.tsx — the company theme pair: CompanyDetails.theme + the theme JSON (config.loadTheme), by isDark.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { act, cleanup, render } from "@testing-library/react";
import {
  SharedWebUiProvider,
  buildCustomThemeCss,
  changeTheme,
  findThemePair,
  isDarkThemeSignal,
  readCompanyThemeName,
  setCompanyDetails,
  setCustomThemes,
  themePairSignal,
  themeSignal,
  toCustomThemeList,
  unwrapThemesModule,
  type CustomTheme,
  type CustomThemeMap,
  type CustomThemesModule,
  type UiConfig,
} from "../src/index.ts";
/** The JSON of sor /content-load?query=theme: a list, light and dark told apart by isDark. */
const orgThemes: CustomTheme[] = [
  { name: "org-dark", isDark: true, variables: { "color-base-100": "oklch(13% 0.028 261.692)", "color-primary": "oklch(0.4498 0.1884 261.08)" } },
  { name: "org-light", isDark: false, variables: { "color-base-100": "oklch(100% 0 0)", "--radius-box": "1rem" } },
];
/** Both entries share one name: isDark decides. */
const sameNameThemes: CustomTheme[] = [
  { name: "org", isDark: false, variables: { "color-primary": "red" } },
  { name: "org", isDark: true, variables: { "color-primary": "blue" } },
];
function readStyleText(): string {
  const styleElement = document.getElementById("shared-lib-web-custom-themes");
  return styleElement?.textContent ?? "";
}
/** Runs fn with console.error / console.warn muted; returns the error messages. */
function captureErrors(fn: () => void): string[] {
  const messages: string[] = [];
  const originalError = console.error;
  console.error = (message: unknown) => {
    messages.push(String(message));
  };
  try {
    fn();
  } finally {
    console.error = originalError;
  }
  return messages;
}
function renderApp(config: UiConfig): void {
  render(<SharedWebUiProvider config={config}><p>page</p></SharedWebUiProvider>);
}
async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}
describe("company theme pair", () => {
  afterEach(() => {
    cleanup();
    setCompanyDetails(null);
    setCustomThemes([]);
    localStorage.clear();
  });
  it("builds a [data-theme] rule with color-scheme and the -- variables", () => {
    const css = buildCustomThemeCss(orgThemes[1], "org-light");
    expect(css).toContain('[data-theme="org-light"]');
    expect(css).toContain("color-scheme: light;");
    expect(css).toContain("--color-base-100: oklch(100% 0 0);");
    expect(css).toContain("--radius-box: 1rem;");
  });
  it("skips unsafe names and values", () => {
    const badTheme = { name: "x", variables: { "color-primary": "red; } body { display: none", "bad key": "1" } };
    const css = buildCustomThemeCss(badTheme);
    expect(css.includes("display")).toBe(false);
    expect(css.includes("bad key")).toBe(false);
    expect(buildCustomThemeCss({ name: 'a"] body {', variables: {} })).toBe("");
  });
  it("findThemePair picks light and dark by isDark (org-light / org-dark, or both named org)", () => {
    const pair = findThemePair(orgThemes, "org");
    expect(pair?.light.name).toBe("org-light");
    expect(pair?.dark.name).toBe("org-dark");
    const samePair = findThemePair(sameNameThemes, "org");
    expect(samePair?.light.variables["color-primary"]).toBe("red");
    expect(samePair?.dark.variables["color-primary"]).toBe("blue");
    const otherCompany = captureErrors(() => {
      expect(findThemePair(orgThemes, "acme")).toBeNull();
    });
    expect(otherCompany.length).toBe(1);
  });
  it("no company theme: DaisyUI light / dark", async () => {
    localStorage.setItem("CUSTOM-THEME", "dark");
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.resolve(orgThemes) });
    await flush();
    expect(themeSignal.value).toBe("dark");
    expect(themePairSignal.value).toEqual({ light: "light", dark: "dark" });
  });
  it("company theme + loadTheme: writes org-light / org-dark and switches with the mode", async () => {
    localStorage.setItem("CUSTOM-THEME", "dark");
    let finishLoading: (themesModule: CustomThemesModule) => void = () => {};
    const loading = new Promise<CustomThemesModule>((resolve) => {
      finishLoading = resolve;
    });
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => loading });
    act(() => {
      setCompanyDetails({ appName: "Org", theme: "org" });
    });
    // Still loading: DaisyUI meanwhile.
    expect(themeSignal.value).toBe("dark");
    await act(async () => {
      finishLoading({ default: orgThemes });
      await loading;
    });
    expect(themeSignal.value).toBe("org-dark");
    expect(isDarkThemeSignal.value).toBe(true);
    const css = readStyleText();
    expect(css).toContain('[data-theme="org-light"]');
    expect(css).toContain('[data-theme="org-dark"]');
    expect(css).toContain("color-scheme: dark;");
    act(() => {
      changeTheme("light");
    });
    expect(themeSignal.value).toBe("org-light");
    expect(isDarkThemeSignal.value).toBe(false);
  });
  it("both entries named org: written as org-light / org-dark", async () => {
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.resolve(sameNameThemes) });
    act(() => {
      setCompanyDetails({ theme: "org" });
    });
    await flush();
    expect(themePairSignal.value).toEqual({ light: "org-light", dark: "org-dark" });
    expect(readStyleText()).toContain("--color-primary: blue;");
  });
  it("a failed load is logged and falls back to DaisyUI", async () => {
    localStorage.setItem("CUSTOM-THEME", "dark");
    const originalError = console.error;
    const messages: string[] = [];
    console.error = (message: unknown) => {
      messages.push(String(message));
    };
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.reject(new Error("offline")) });
    act(() => {
      setCompanyDetails({ theme: "org" });
    });
    await flush();
    console.error = originalError;
    expect(themeSignal.value).toBe("dark");
    expect(messages.some((message) => message.includes("config.loadTheme"))).toBe(true);
  });
  it("a company theme without a dark entry is logged and falls back to DaisyUI", async () => {
    const lightOnly: CustomTheme[] = [{ name: "org-light", isDark: false, variables: {} }];
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.resolve(lightOnly) });
    await flush();
    const messages = captureErrors(() => {
      setCompanyDetails({ theme: "org" });
    });
    expect(messages.some((message) => message.includes("no a dark"))).toBe(true);
    expect(themePairSignal.value).toEqual({ light: "light", dark: "dark" });
    expect(readStyleText()).toBe("");
  });
  it("readCompanyThemeName: theme, else tenant, else default", () => {
    expect(readCompanyThemeName({ theme: "org", tenant: "acme" })).toBe("org");
    expect(readCompanyThemeName({ tenant: "acme" })).toBe("acme");
    expect(readCompanyThemeName({})).toBe("default");
    expect(readCompanyThemeName(null)).toBe("default");
  });
  it("no theme: the tenant's pair is used", async () => {
    const acmeThemes: CustomTheme[] = [
      { name: "acme-light", isDark: false, variables: {} },
      { name: "acme-dark", isDark: true, variables: {} },
    ];
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.resolve(acmeThemes) });
    act(() => {
      setCompanyDetails({ tenant: "acme" });
    });
    await flush();
    expect(themePairSignal.value).toEqual({ light: "acme-light", dark: "acme-dark" });
  });
  it("neither theme nor tenant: the default pair; no JSON at all: DaisyUI without an error", async () => {
    const defaultThemes: CustomTheme[] = [
      { name: "default", isDark: false, variables: {} },
      { name: "default", isDark: true, variables: {} },
    ];
    renderApp({ appNameKey: "CUSTOM", loadTheme: () => Promise.resolve(defaultThemes) });
    act(() => {
      setCompanyDetails({ appName: "No theme" });
    });
    await flush();
    expect(themePairSignal.value).toEqual({ light: "default-light", dark: "default-dark" });
    const messages = captureErrors(() => {
      act(() => {
        setCustomThemes([]);
      });
    });
    const themeMessages = messages.filter((message) => message.includes("shared-lib-web:"));
    expect(themeMessages.length).toBe(0);
    expect(themePairSignal.value).toEqual({ light: "light", dark: "dark" });
  });
  it("toCustomThemeList / unwrapThemesModule: lists, objects keyed by name and JSON modules", () => {
    const themeMap: CustomThemeMap = { "org-dark": { isDark: true, variables: {} }, "org-light": { variables: {} } };
    const list = toCustomThemeList(themeMap);
    expect(list[0].name).toBe("org-dark");
    expect(unwrapThemesModule({ default: orgThemes }).length).toBe(2);
    expect(unwrapThemesModule(null).length).toBe(0);
    expect(toCustomThemeList(null).length).toBe(0);
  });
});
