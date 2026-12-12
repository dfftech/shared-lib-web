// company-details.test.tsx — company / brand details: config.companyDetails, setCompanyDetails, AppBrand.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { signal } from "@preact/signals-react";
import { act, cleanup, render } from "@testing-library/react";
import {
  SharedWebUiProvider,
  companyDetailsSignal,
  readAppNameLabel,
  readCompanyDetails,
  readSavedCompanyDetails,
  languagesSignal,
  AppStorage,
  COMPANY_DETAILS,
  readLogoUrl,
  setCompanyDetails,
  type CompanyDetails,
  type UiConfig,
} from "../src/index.ts";
import { AppBrand } from "../src/components/app-brand.tsx";

const companyReply: CompanyDetails = {
  appName: "YourAppName",
  companyName: "YourBrandName",
  faviconUrl: "https://www.w3.org/favicon.ico",
  logoUrl: "https://www.w3.org/Icons/w3c_home.png",
  logoDarkUrl: "https://www.w3.org/Icons/w3c_home_dark.png",
};

const realReply = {
  data: {
    appName: "YourAppName",
    logoUrl: "https://example.com/logo.png",
    faviconUrl: "https://www.w3.org/favicon.ico",
    companyName: "YourBrandName",
    logoDarkUrl: "",
    tenant: "local",
    locales: [
      { id: "en-US", lang: "en", country: "US", name: "English", dir: "ltr", locale: "English", active: true },
      { id: "es-ES", lang: "es", country: "ES", name: "Español", dir: "ltr", locale: "Español", active: true },
      { id: "fr-FR", lang: "fr", country: "FR", name: "Français", dir: "ltr", locale: "Français", active: true },
    ],
  },
  meta: { requestId: "fea9fd8f-c6e7-4fbf-bf7e-f237784d63b8", duration: 1530 },
};
describe("company details", () => {
  afterEach(() => {
    cleanup();
    setCompanyDetails(null);
    localStorage.clear();
  });

  it("readCompanyDetails: the object or { data }, only text fields", () => {
    const fromData = readCompanyDetails({ data: companyReply });
    expect(fromData?.companyName).toBe("YourBrandName");
    const partial = readCompanyDetails({ appName: "A", logoUrl: "", extra: 1 });
    expect(partial?.appName).toBe("A");
    expect(partial?.logoUrl).toBe(undefined);
    expect(readCompanyDetails(null)).toBe(null);
  });

  it("reads the reply { data: { appName, logoUrl, tenant, locales: [rows with id / name / dir / active] }, meta }", () => {
    const details = readCompanyDetails(realReply);
    expect(details?.appName).toBe("YourAppName");
    expect(details?.logoUrl).toBe("https://example.com/logo.png");
    expect(details?.logoDarkUrl).toBe(undefined);
    expect(details?.tenant).toBe("local");
    expect(details?.locales?.length).toBe(3);
  });
  it("setCompanyDetails: the locales (id / name / dir / active) are the language list and the details are saved for the microfrontends", () => {
    expect(readSavedCompanyDetails()).toBe(null);
    setCompanyDetails(realReply);
    expect(languagesSignal.value.map((language) => language.code).join(",")).toBe("en-US,es-ES,fr-FR");
    expect(languagesSignal.value[1]?.label).toBe("Español");
    expect(languagesSignal.value[1]?.direction).toBe("ltr");
    expect(AppStorage.getData(COMPANY_DETAILS) === null).toBe(false);
    const saved = readSavedCompanyDetails();
    expect(saved?.appName).toBe("YourAppName");
    expect(saved?.locales?.length).toBe(3);
  });
  it("companyDetails signal with locales: the language list is set, and a later value with other locales replaces it", async () => {
    const companySignal = signal<unknown>(null);
    const config: UiConfig = { appNameKey: "CO", companyDetails: companySignal };
    render(<SharedWebUiProvider config={config}><p>page</p></SharedWebUiProvider>);
    expect(languagesSignal.value.length).toBe(0);
    await act(async () => {
      companySignal.value = realReply;
    });
    expect(languagesSignal.value.map((language) => language.code).join(",")).toBe("en-US,es-ES,fr-FR");
    await act(async () => {
      companySignal.value = { data: { appName: "A", locales: [{ id: "en-US", name: "English", active: true }, { id: "ar-SA", name: "العربية", dir: "rtl", active: true }] } };
    });
    expect(languagesSignal.value.map((language) => language.code).join(",")).toBe("en-US,ar-SA");
    expect(languagesSignal.value[1]?.direction).toBe("rtl");
  });
  it("company details without locales leave the language list as it is", async () => {
    const companySignal = signal<unknown>(null);
    const config: UiConfig = { appNameKey: "CO", companyDetails: companySignal };
    render(<SharedWebUiProvider config={config}><p>page</p></SharedWebUiProvider>);
    await act(async () => {
      companySignal.value = realReply;
    });
    await act(async () => {
      companySignal.value = { data: { appName: "Only name" } };
    });
    expect(languagesSignal.value.length).toBe(3);
  });
  it("an inactive locale is not offered", () => {
    setCompanyDetails({ data: { appName: "A", locales: [{ id: "en-US", name: "English", active: true }, { id: "de-DE", name: "Deutsch", active: false }] } });
    expect(languagesSignal.value.map((language) => language.code).join(",")).toBe("en-US");
  });
  it("an empty reply ({}) saves nothing", () => {
    setCompanyDetails({});
    expect(readSavedCompanyDetails()).toBe(null);
  });
  it("the logo and the app name come only from the company details", () => {
    expect(readLogoUrl(true, companyReply)).toBe(companyReply.logoDarkUrl);
    expect(readLogoUrl(false, companyReply)).toBe(companyReply.logoUrl);
    expect(readLogoUrl(true, { logoUrl: "/co.png" })).toBe("/co.png");
    expect(readLogoUrl(true, { appName: "X" })).toBe(undefined);
    expect(readLogoUrl(true, null)).toBe(undefined);
    const config: UiConfig = { appNameKey: "CO", companyDetails: signal<unknown>(null) };
    expect(readAppNameLabel(config, companyReply)).toBe("YourAppName");
    expect(readAppNameLabel(config, null)).toBe("");
    expect(readAppNameLabel(config, {})).toBe("CO");
  });
  it("companyDetails (signal): no name and no logo until it arrives, then brand, favicon and tab title update", async () => {
    const companySignal = signal<CompanyDetails | null>(null);
    const config: UiConfig = { appNameKey: "CO", companyDetails: companySignal };
    const view = render(<SharedWebUiProvider config={config}><AppBrand /></SharedWebUiProvider>);
    expect(view.container.textContent?.includes("CO")).toBe(false);
    expect(view.container.querySelector("img")).toBe(null);
    await act(async () => {
      companySignal.value = companyReply;
    });
    expect(companyDetailsSignal.value?.companyName).toBe("YourBrandName");
    expect(view.container.textContent).toContain("YourAppName");
    const logo = view.container.querySelector("img");
    expect(logo?.getAttribute("src")).toBe(companyReply.logoUrl);
    expect(logo?.getAttribute("alt")).toBe("YourBrandName");
    const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    expect(icon?.href).toBe(companyReply.faviconUrl);
    expect(document.title).toBe("YourAppName");
  });
  it("companyDetails {} (an error reply): the label is appNameKey, no logo", async () => {
    const config: UiConfig = { appNameKey: "CO", companyDetails: signal<unknown>({}) };
    const view = render(<SharedWebUiProvider config={config}><AppBrand /></SharedWebUiProvider>);
    await act(async () => {
      await Promise.resolve();
    });
    expect(view.container.textContent).toContain("CO");
    expect(view.container.querySelector("img")).toBe(null);
  });
  it("config.isAppNameHidden: the logo without the name text", async () => {
    const config: UiConfig = {
      appNameKey: "CO",
      companyDetails: signal<unknown>({ appName: "Company App", logoUrl: "/light.svg" }),
      isAppNameHidden: true,
    };
    const view = render(<SharedWebUiProvider config={config}><AppBrand /></SharedWebUiProvider>);
    await act(async () => {
      await Promise.resolve();
    });
    expect(view.container.querySelector("img")?.getAttribute("src")).toBe("/light.svg");
    expect(view.container.textContent?.includes("Company App")).toBe(false);
    expect(view.container.querySelector("a")?.getAttribute("aria-label")).toBe("Company App");
  });
  it("isAppNameHidden missing: the name shows (default false)", async () => {
    const config: UiConfig = { appNameKey: "CO", companyDetails: signal<unknown>({ appName: "Company App", logoUrl: "/light.svg" }) };
    const view = render(<SharedWebUiProvider config={config}><AppBrand /></SharedWebUiProvider>);
    await act(async () => {
      await Promise.resolve();
    });
    expect(view.container.textContent).toContain("Company App");
  });
});
