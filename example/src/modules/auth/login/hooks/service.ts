// Session state of the example (who is logged in). Uses the library session:
//   startSession(user, isRemembered)         -> sessionStorage ORG-AUTH_USER (the token stays in the cookie), localStorage ORG-REMEMBER_ME
//   restoreSession()                         -> done by SharedWebUiProvider on start (a refresh keeps you signed in)
//   Branches and menu: app-init/app-init.service.ts loads them after sign in, removed on sign out.
//   endSession()                             -> clears AppStorage but keeps LANG, THEME, MENU_MODE ...
import { computed } from "@preact/signals-react";
import {
  authUserSignal,
  endSession as endSharedSession,
  isAuthenticatedSignal,
  startSession as startSharedSession,
} from "shared-lib-web";
import { ConstValue } from "dff-util";

function readSessionEmail(): string {
  const user = authUserSignal.value;
  return user?.email ?? ConstValue.EMPTY;
}

/** Email of the signed-in user, or "". */
export const sessionEmail = computed(readSessionEmail);

/** true when signed in. */
export const isLoggedIn = isAuthenticatedSignal;


/** Fake login: any email works. A real app signs in with the login API (the server sets the token cookie). */
export function startSession(email: string, remember: boolean): void {
  // persona + roles: the menu request (util /authorization/<persona>?roles=...); id: the branches (/load/BRANCHS?profile=).
  const user = { id: email, email: email, persona: "admin", roles: ["ADMIN_ADMIN"] };
  startSharedSession(user, remember);
}

/** Log out. */
export function endSession(): void {
  endSharedSession();
}
