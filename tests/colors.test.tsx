// colors.test.tsx — config.colors: actions (buttons, links, icons) are secondary, the selected menu entry is accent and
// headings are primary by default; each role can be any theme colour.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { cleanup, render } from "@testing-library/react";
import {
  DEFAULT_COLORS,
  HeadLayout,
  SharedWebUiProvider,
  TypeButton,
  TypeIcon,
  readColors,
  type ColorConfig,
  type UiConfig,
} from "../src/index.ts";
import { AppLayout } from "../src/layout.ts";
import { testConfig } from "./test-config.ts";
function buildConfig(colors?: ColorConfig): UiConfig {
  return { ...testConfig, colors: colors };
}
function renderWith(config: UiConfig, element: React.ReactElement) {
  return render(<SharedWebUiProvider config={config}>{element}</SharedWebUiProvider>);
}
describe("readColors", () => {
  it("defaults: action secondary, selected accent, heading primary", () => {
    expect(DEFAULT_COLORS.action).toBe("secondary");
    expect(DEFAULT_COLORS.selected).toBe("accent");
    expect(DEFAULT_COLORS.heading).toBe("primary");
    const colors = readColors(buildConfig());
    expect(colors.button).toBe("btn-secondary");
    expect(colors.actionText).toBe("text-secondary");
    expect(colors.heading).toBe("text-primary");
    expect(colors.selectedSurface).toBe("bg-accent text-accent-content");
    expect(colors.menuSelected.includes("--color-accent")).toBe(true);
  });
  it("every colour name works for every role", () => {
    const names = ["primary", "secondary", "accent", "base", "neutral", "success", "error", "warning", "info"] as const;
    for (const name of names) {
      const colors = readColors(buildConfig({ action: name, selected: name, heading: name }));
      expect(colors.button.length > 0).toBe(true);
      expect(colors.actionText.length > 0).toBe(true);
      expect(colors.menuSelected.includes("--menu-active-bg")).toBe(true);
      expect(colors.selectedSurface.length > 0).toBe(true);
      expect(colors.heading.length > 0).toBe(true);
    }
    const base = readColors(buildConfig({ action: "base", selected: "base", heading: "base" }));
    expect(base.heading).toBe("text-base-content");
    expect(base.menuSelected.includes("--color-base-300")).toBe(true);
  });
  it("a wrong value falls back to the default of its role", () => {
    const wrong = { action: "pink" } as unknown as ColorConfig;
    expect(readColors(buildConfig(wrong)).button).toBe("btn-secondary");
  });
});
describe("components use the colour roles", () => {
  afterEach(cleanup);
  it("TypeButton: the action colour by default, an explicit action wins", async () => {
    const view = renderWith(buildConfig(), <><TypeButton label="Save" /><TypeButton label="Other" action="primary" /></>);
    await view.findByText("Save");
    expect(view.getByText("Save").closest("button")?.className.includes("btn-secondary")).toBe(true);
    expect(view.getByText("Other").closest("button")?.className.includes("btn-primary")).toBe(true);
  });
  it("TypeButton: config.colors.action changes the default; ghost and link buttons get the action text", async () => {
    const view = renderWith(buildConfig({ action: "success" }), <><TypeButton label="Save" /><TypeButton label="Cancel" action="ghost" /></>);
    await view.findByText("Save");
    expect(view.getByText("Save").closest("button")?.className.includes("btn-success")).toBe(true);
    expect(view.getByText("Cancel").closest("button")?.className.includes("text-success")).toBe(true);
  });
  it("TypeIcon: a clickable icon uses the action colour, a plain icon does not, color overrides", async () => {
    const view = renderWith(buildConfig(), <><TypeIcon name="Users" title="plain" /><TypeIcon name="Pencil" title="edit" onPress={() => undefined} /><TypeIcon name="Pencil" title="err" color="error" onPress={() => undefined} /></>);
    await view.findByTitle("edit");
    const svgs = view.container.querySelectorAll("svg");
    expect(svgs[0]?.getAttribute("class")?.includes("text-secondary")).toBe(false);
    expect(svgs[1]?.getAttribute("class")?.includes("text-secondary")).toBe(true);
    expect(svgs[2]?.getAttribute("class")?.includes("text-error")).toBe(true);
  });
  it("HeadLayout: the title is primary by default and follows config.colors.heading", async () => {
    const first = renderWith(buildConfig(), <HeadLayout title="Users" />);
    await first.findByText("Users");
    expect(first.getByText("Users").className.includes("text-primary")).toBe(true);
    first.unmount();
    const second = renderWith(buildConfig({ heading: "accent" }), <HeadLayout title="Users" />);
    await second.findByText("Users");
    expect(second.getByText("Users").className.includes("text-accent")).toBe(true);
  });
  it("sidebar: the menu list sets the selected colour (accent by default)", async () => {
    const view = renderWith(buildConfig(), <AppLayout><p>page</p></AppLayout>);
    await view.findByText("page");
    const menu = view.container.querySelector("ul.menu");
    expect(menu?.className.includes("[--menu-active-bg:var(--color-accent)]")).toBe(true);
    view.unmount();
    const other = renderWith(buildConfig({ selected: "info" }), <AppLayout><p>page</p></AppLayout>);
    await other.findByText("page");
    const otherMenu = other.container.querySelector("ul.menu");
    expect(otherMenu?.className.includes("[--menu-active-bg:var(--color-info)]")).toBe(true);
  });
});
