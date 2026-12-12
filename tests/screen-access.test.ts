// screen-access.test.ts — isAccessDenied: false when allowed, a warning toast and true when denied.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { isAccessDenied, clearToasts, navigationSignal, openPage, toastsSignal } from "../src/index.ts";
function resetState(): void {
  clearToasts();
  navigationSignal.value = [];
  openPage("/");
}
describe("isAccessDenied", () => {
  afterEach(resetState);
  it("allowed: returns false and shows no toast", () => {
    navigationSignal.value = [{ id: "users", labelKey: "Users", path: "/users", permissions: { read: true, delete: true } }];
    openPage("/users");
    expect(isAccessDenied("delete")).toBe(false);
    expect(toastsSignal.value.length).toBe(0);
  });
  it("denied: returns true and shows the permission denied warning", () => {
    navigationSignal.value = [{ id: "users", labelKey: "Users", path: "/users", permissions: { read: true, delete: false } }];
    openPage("/users");
    expect(isAccessDenied("delete")).toBe(true);
    const toast = toastsSignal.value[0];
    expect(toast?.type).toBe("warning");
    expect(toast?.message).toBe("Permission denied");
  });
});
