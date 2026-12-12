// auth-session.test.ts — sign in sets the user first, keeps no token (cookie only), and restores after a refresh.
import { afterEach, describe, it } from "node:test";
import { expect } from "./expect.ts";
import { effect } from "@preact/signals-react";
import { AppStorage, AUTH_USER, SESSION_INFO, TOKEN, authUserSignal, endSession, isAuthenticatedSignal, restoreSession, setAppConfig, startSession, type AuthUser } from "../src/index.ts";
import { emptyCompanyDetails } from "./company-signal.ts";

/** What the sign-in follower saw. */
const seenUsers: Array<AuthUser | null> = [];

/** Like the loaders that run on sign in: reads the user when the session starts. */
function followSignIn(): void {
  const isSignedIn = isAuthenticatedSignal.value;
  if (isSignedIn) {
    const user = authUserSignal.peek();
    seenUsers.push(user);
  }
}

describe("startSession", () => {
  afterEach(() => {
    endSession([], false);
    seenUsers.length = 0;
  });

  it("the user is already there when isAuthenticatedSignal turns true", () => {
    setAppConfig({ appNameKey: "AUTHTEST", companyDetails: emptyCompanyDetails });
    const stop = effect(followSignIn);
    startSession({ id: "P1", persona: "admin", roles: ["ADMIN_ADMIN"] });
    stop();
    expect(seenUsers.length).toBe(1);
    expect(seenUsers[0]?.id).toBe("P1");
    expect(seenUsers[0]?.persona).toBe("admin");
  });
  it("does not store the token (cookie only)", () => {
    setAppConfig({ appNameKey: "AUTHTEST", companyDetails: emptyCompanyDetails });
    startSession({ id: "P1" });
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(AppStorage.getData(TOKEN)).toBeNull();
    expect(sessionStorage.getItem("AUTHTEST-TOKEN")).toBeNull();
  });
  it("restoreSession after a refresh: signed in again from AUTH_USER or SESSION_INFO (no stored token needed)", () => {
    setAppConfig({ appNameKey: "AUTHTEST", companyDetails: emptyCompanyDetails });
    AppStorage.setData(AUTH_USER, { id: "P2", name: "Ravi" });
    restoreSession();
    expect(isAuthenticatedSignal.value).toBe(true);
    expect(authUserSignal.value?.id).toBe("P2");
    endSession([], false);
    AppStorage.setData(SESSION_INFO, { sub: "P3" });
    restoreSession();
    expect(isAuthenticatedSignal.value).toBe(true);
    endSession([], false);
    restoreSession();
    expect(isAuthenticatedSignal.value).toBe(false);
  });
});
