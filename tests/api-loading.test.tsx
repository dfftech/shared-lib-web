// api-loading.test.tsx — config signals (companyDetails, supportLanguages, branches, menuNavigation): the provider follows them
// and applies every new value at once. The library never calls the backend. type "mfe" follows only the company details and the
// languages; type "shell" uses paths for pages.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { signal } from "@preact/signals-react";
import {
  SharedWebUiProvider,
  branchesSignal,
  companyDetailsSignal,
  endSession,
  languagesSignal,
  navigationLoadingSignal,
  navigationSignal,
  readCurrentPage,
  type UiConfig,
} from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";
const REPLIES: Record<string, unknown> = {
  "/languages": { data: [{ code: "en-US", name: "English", isDefault: true }, { code: "fr-FR", name: "Français" }] },
  "/branches": { data: [{ id: "B1", name: "Main", isDefault: true }, { id: "B2", name: "North" }] },
  "/menu": { data: [{ id: "HOME", name: "Home", href: "/", read: true }, { id: "USERS", name: "Users", href: "/users", read: true }] },
};
let fetchCalls = 0;
async function countingFetch(): Promise<Response> {
  fetchCalls += 1;
  return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
}
function buildConfig(): UiConfig {
  return {
    appNameKey: "APITEST",
    companyDetails: signal<unknown>(null),
    supportLanguages: signal<unknown>(null),
    branches: signal<unknown>(null),
    menuNavigation: signal<unknown>(null),
  };
}
describe("config signals", () => {
  afterEach(() => {
    cleanup();
    endSession([], false);
    sessionStorage.clear();
    localStorage.clear();
    fetchCalls = 0;
  });
  it("spa: null first (menu skeleton, no languages, no switcher), every new value is applied at once (no calls)", async () => {
    globalThis.fetch = countingFetch as typeof fetch;
    const config = buildConfig();
    const langSignal = config.supportLanguages as ReturnType<typeof signal<unknown>>;
    const branchSignal = config.branches as ReturnType<typeof signal<unknown>>;
    const navSignal = config.menuNavigation as ReturnType<typeof signal<unknown>>;
    render(<SharedWebUiProvider config={config}><p>page</p></SharedWebUiProvider>);
    expect(navigationLoadingSignal.value).toBe(true);
    expect(branchesSignal.value.length).toBe(0);
    await act(async () => {
      langSignal.value = REPLIES["/languages"];
      branchSignal.value = REPLIES["/branches"];
      navSignal.value = REPLIES["/menu"];
    });
    expect(languagesSignal.value.length).toBe(2);
    expect(branchesSignal.value.length).toBe(2);
    expect(navigationLoadingSignal.value).toBe(false);
    expect(navigationSignal.value.length).toBe(2);
    await act(async () => {
      navSignal.value = { data: [{ id: "ONLY", name: "Only", href: "/only", read: true }] };
    });
    expect(navigationSignal.value.length).toBe(1);
    await act(async () => {
      navSignal.value = null;
    });
    expect(navigationLoadingSignal.value).toBe(true);
    expect(fetchCalls).toBe(0);
  });
  it("companyDetails (required): the reply applies at once", async () => {
    const config = buildConfig();
    const companySignal = config.companyDetails as ReturnType<typeof signal<unknown>>;
    render(<SharedWebUiProvider config={config}><p>page</p></SharedWebUiProvider>);
    await act(async () => {
      companySignal.value = { appName: "Shop", companyName: "Shop Ltd" };
    });
    await waitFor(() => expect(companyDetailsSignal.value?.companyName).toBe("Shop Ltd"));
  });
  it("mfe: only the languages and the company details are followed; branches and menu are not", async () => {
    const config = buildConfig();
    const langSignal = config.supportLanguages as ReturnType<typeof signal<unknown>>;
    const branchSignal = config.branches as ReturnType<typeof signal<unknown>>;
    const navSignal = config.menuNavigation as ReturnType<typeof signal<unknown>>;
    render(<SharedWebUiProvider type="mfe" config={config}><p>page</p></SharedWebUiProvider>);
    await act(async () => {
      langSignal.value = REPLIES["/languages"];
      branchSignal.value = REPLIES["/branches"];
      navSignal.value = REPLIES["/menu"];
    });
    expect(languagesSignal.value.length).toBe(2);
    expect(branchesSignal.value.length).toBe(0);
    expect(navigationLoadingSignal.value).toBe(false);
    expect(navigationSignal.value.length).toBe(0);
  });
  it("shell: pages are paths by default (/settings), spa: ?page=settings", async () => {
    window.history.pushState({}, "", "/settings");
    const config: UiConfig = { appNameKey: "SHELLTEST", companyDetails: emptyCompanyDetails };
    const view = render(<SharedWebUiProvider type="shell" config={config}><p>page</p></SharedWebUiProvider>);
    expect(readCurrentPage()).toBe("/settings");
    view.unmount();
    window.history.pushState({}, "", "/?page=forms");
    render(<SharedWebUiProvider type="spa" config={config}><p>page</p></SharedWebUiProvider>);
    expect(readCurrentPage()).toBe("/forms");
    window.history.pushState({}, "", "/");
  });
});
