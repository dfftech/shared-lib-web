// Tests for the app kind (tenant core -> "admin", else the tenant), the saved APP_KIND, appReady holds and the settings dialog rows.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { signal } from "@preact/signals-react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  APP_KIND,
  AppStorage,
  SharedWebUiProvider,
  appKindSignal,
  clearBranch,
  endSession,
  isAdminKind,
  isAppReadySignal,
  readAppReadyPending,
  readSavedAppKind,
  registerAppReady,
  setBranches,
  setCompanyDetails,
  startSession,
  unregisterAppReady,
  type UiConfig,
} from "../src/index.ts";
import { SettingsMenu } from "../src/components/settings-menu.tsx";
import { testConfig } from "./test-config.ts";
function testAdminKind(): void {
  setCompanyDetails({ tenant: "core" });
  expect(appKindSignal.value).toBe("admin");
  setCompanyDetails({ tenant: " Core " });
  expect(appKindSignal.value).toBe("admin");
  expect(isAdminKind(appKindSignal.value)).toBe(true);
}
function testClientKind(): void {
  setCompanyDetails({ tenant: "dealer" });
  expect(appKindSignal.value).toBe("dealer");
  expect(isAdminKind(appKindSignal.value)).toBe(false);
}
function testUnknownKind(): void {
  setCompanyDetails(null);
  expect(appKindSignal.value).toBe(null);
  expect(isAdminKind(null)).toBe(false);
}
function testAdminTenantFromConfig(): void {
  const config: UiConfig = { ...testConfig, adminTenant: "root" };
  render(<SharedWebUiProvider config={config}><p>kind</p></SharedWebUiProvider>);
  act(() => setCompanyDetails({ tenant: "root" }));
  expect(appKindSignal.value).toBe("admin");
  act(() => setCompanyDetails({ tenant: "core" }));
  expect(appKindSignal.value).toBe("core");
}
function testKindSaved(): void {
  render(<SharedWebUiProvider config={testConfig}><p>kind</p></SharedWebUiProvider>);
  act(() => setCompanyDetails({ tenant: "dealer" }));
  expect(readSavedAppKind()).toBe("dealer");
  expect(localStorage.getItem(`${testConfig.appNameKey}-${APP_KIND}`)).toBe("dealer");
  act(() => endSession());
  expect(readSavedAppKind()).toBe("dealer");
  AppStorage.removeData(APP_KIND);
}
function testAppReady(): void {
  expect(isAppReadySignal.value).toBe(true);
  const store = signal(false);
  registerAppReady("store", store);
  registerAppReady("profile", readProfileReady);
  expect(isAppReadySignal.value).toBe(false);
  expect(readAppReadyPending()).toEqual(["store", "profile"]);
  store.value = true;
  profileReady.value = true;
  expect(isAppReadySignal.value).toBe(true);
  profileReady.value = false;
  expect(readAppReadyPending()).toEqual(["profile"]);
  unregisterAppReady("store");
  unregisterAppReady("profile");
  expect(isAppReadySignal.value).toBe(true);
}
const profileReady = signal(false);
function readProfileReady(): boolean {
  return profileReady.value;
}
async function testSettingsRows(): Promise<void> {
  startSession({ id: "U1", name: "Admin User", email: "dealer@admin.com", mobile: "0000000000", roles: ["Organization Admin"] });
  setBranches({ data: [{ id: "B1", name: "North store" }, { id: "B2", name: "South store" }] });
  render(
    <SharedWebUiProvider config={testConfig}>
      <SettingsMenu showUserDetails userDetailFields={["name", "role"]} />
    </SharedWebUiProvider>,
  );
  const settingsButton = await screen.findByRole("button", { name: "Settings" });
  fireEvent.click(settingsButton);
  const dialog = screen.getByRole("dialog", { name: "Settings" });
  expect(within(dialog).getByText("Admin User")).toBeTruthy();
  expect(within(dialog).getByText("Organization Admin")).toBeTruthy();
  expect(within(dialog).queryByText("dealer@admin.com")).toBeNull();
  expect(within(dialog).getByRole("button", { name: "Branch: North store" })).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "South store" }));
  expect(within(dialog).getByRole("button", { name: "Branch: South store" })).toBeTruthy();
  act(() => {
    endSession();
    clearBranch();
  });
}
describe("app kind, app ready and settings rows", function describeAppKind() {
  afterEach(cleanup);
  it("tenant core is admin", testAdminKind);
  it("another tenant is the tenant value", testClientKind);
  it("no company details: unknown kind", testUnknownKind);
  it("config.adminTenant picks the admin tenant", testAdminTenantFromConfig);
  it("saves the kind in localStorage and keeps it on log out", testKindSaved);
  it("holds the app until every registered condition is true", testAppReady);
  it("settings dialog: user details, branch dropdown", testSettingsRows);
});
