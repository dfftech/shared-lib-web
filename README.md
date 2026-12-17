# shared-lib-web

React 19 UI library for DesignForFeature apps. One provider gives you the app shell (layouts, menu, pages without a
router), light / dark themes, translations with RTL / LTR, the session, permissions, `Type*` form controls on
react-hook-form, overlays, data views, skeletons, and the `AppHttp` / `AppStorage` helpers. Built on `dff-util`.

This README is about **how to use** the library. Every public export is in one of the sections below.

| Import from | What you get |
| --- | --- |
| `shared-lib-web` | provider, hooks, signals, services, `Type*` controls, components, page blocks, skeletons, `AppHttp`, `AppStorage`, types |
| `shared-lib-web/layout` | optional app shell: `AppLayout`, `AsideLayout`, `AuthLayout` and their parts |
| `shared-lib-web/markdown` | optional markdown controls: `TypeMdx`, `TypeMdv`, `TypeLangMd` (needs `@uiw/react-md-editor`) |
| `shared-lib-web/styles.css` | lets Tailwind see the class names used inside the library |

## Contents

1. [Install](#1-install)
2. [Quick start](#2-quick-start)
3. [Configuration (`UiConfig`)](#3-configuration-uiconfig)
4. [App types: spa, shell, mfe](#4-app-types-spa-shell-mfe)
5. [Provider and hooks](#5-provider-and-hooks)
6. [Pages without a router](#6-pages-without-a-router)
7. [Session and sign in](#7-session-and-sign-in)
8. [Permissions](#8-permissions)
9. [Menu and navigation](#9-menu-and-navigation)
10. [Branches](#10-branches)
11. [Company details and brand](#11-company-details-and-brand)
12. [Languages and translations](#12-languages-and-translations)
13. [Themes (light / dark)](#13-themes-light--dark)
14. [Layouts (`shared-lib-web/layout`)](#14-layouts-shared-lib-weblayout)
15. [Page blocks](#15-page-blocks)
16. [Form controls](#16-form-controls)
17. [Buttons, icons, menus and filters](#17-buttons-icons-menus-and-filters)
18. [Overlays: modal, drawer, confirm, OTP](#18-overlays-modal-drawer-confirm-otp)
19. [Tables and data views](#19-tables-and-data-views)
20. [Images and videos](#20-images-and-videos)
21. [App parts and feedback](#21-app-parts-and-feedback)
22. [Skeletons](#22-skeletons)
23. [HTTP (`AppHttp`)](#23-http-apphttp)
24. [Storage (`AppStorage`)](#24-storage-appstorage)
25. [Utilities](#25-utilities)
26. [Signals reference](#26-signals-reference)
27. [Types reference](#27-types-reference)

---

## 1. Install

```bash
npm install shared-lib-web dff-util react react-dom @preact/signals-react lucide-react react-hook-form @tanstack/react-table @tanstack/react-virtual
```

```bash
npm install -D tailwindcss @tailwindcss/vite daisyui
```

```bash
npm install @uiw/react-md-editor
```

The last one is only needed when you import `shared-lib-web/markdown`.

**CSS** (`src/index.css`): import the library styles after Tailwind and enable the DaisyUI `light` / `dark` themes.

```css
@import "tailwindcss";
@import "shared-lib-web/styles.css";
@plugin "daisyui" { themes: light --default, dark --prefersdark; }
```

**Vite** (`vite.config.ts`): `dff-util` needs Node's `global`.

```ts
export default defineConfig({ plugins: [react(), tailwindcss()], define: { global: "globalThis" } });
```

**Runtime settings** (`public/env.js`, loaded by `<script src="/env.js"></script>` in `index.html`). Names are
`REACT_APP_` + `appNameKey` + `_` + key, so they can change without a rebuild:

```js
window.env = {
  REACT_APP_ORG_API_BASE_URL: "https://api.example.com/api",   // wins over config.http.baseUrl
};
```

---

## 2. Quick start

```
src/
├── main.tsx                       createRoot(...).render(<Root />)
├── root.tsx                       <SharedWebUiProvider config={config}><App /></SharedWebUiProvider>
├── config.ts                      the UiConfig
├── app-init/app-init-signals.ts   signals for backend data (company, menu, theme ...)
├── app-init/app-init.service.ts   fills those signals
├── app.tsx                        sign-in screen, or the layout + the current page
├── locales/en-US.json             texts per language
└── modules/...                    your pages
```

**`app-init/app-init-signals.ts`** — backend data the library shows. `null` means "not here yet".

```ts
import { signal } from "@preact/signals-react";
import type { CompanySource, CustomThemesModule, MenuSource } from "shared-lib-web";

export const companySignal = signal<CompanySource | null>(null);
export const menuSignal = signal<MenuSource | null>(null);
export const themeSignal = signal<CustomThemesModule | null>(null);
```

**`config.ts`**

```ts
import { readEnvData, toAbsoluteUrl, type LocaleModule, type UiConfig } from "shared-lib-web";
import { companySignal, menuSignal, themeSignal } from "./app-init/app-init-signals.ts";

const APP_NAME_KEY = "ORG";
const envBaseUrl = readEnvData(APP_NAME_KEY, "API_BASE_URL");
export const API_BASE_URL = toAbsoluteUrl(envBaseUrl ?? "/api");

function loadLocale(languageCode: string): Promise<LocaleModule> {
  return import(`./locales/${languageCode}.json`);
}

export const config: UiConfig = {
  appNameKey: APP_NAME_KEY,
  companyDetails: companySignal,
  menuNavigation: menuSignal,
  theme: themeSignal,
  locale: loadLocale,
  layout: { menuMode: "sidebar", headerSettings: "menu" },
  http: {
    baseUrl: API_BASE_URL,
    logoutUrl: "/",
    regenerateUrl: `${API_BASE_URL}/jwt-regenerate`,
    signoutUrl: `${API_BASE_URL}/auth-signout`,
  },
};
```

**`app-init/app-init.service.ts`** — load the company details and theme at start, and the menu after sign in.

```ts
import { effect } from "@preact/signals-react";
import {
  AppHttp, isAuthenticatedSignal, readCompanyDetails, readCompanyThemeName, unwrapData,
  type CompanySource, type CustomThemesModule, type MenuSource,
} from "shared-lib-web";
import { API_BASE_URL } from "../config.ts";
import { companySignal, menuSignal, themeSignal } from "./app-init-signals.ts";

async function loadCompany(): Promise<void> {
  try {
    const reply = await AppHttp.GetShared(`${API_BASE_URL}/company-details`);
    companySignal.value = reply as CompanySource;
    const details = readCompanyDetails(reply);
    const themeName = readCompanyThemeName(details);
    const themeReply = await AppHttp.GetShared(`${API_BASE_URL}/theme-data`, { query: `theme.${themeName}` });
    themeSignal.value = (unwrapData(themeReply) as CustomThemesModule | null) ?? [];
  } catch {
    companySignal.value = {};   // app name falls back to appNameKey
    themeSignal.value = [];     // DaisyUI light / dark
  }
}

async function loadMenu(): Promise<void> {
  menuSignal.value = null;      // menu skeleton
  try {
    const reply = await AppHttp.Get(`${API_BASE_URL}/menu`);
    menuSignal.value = reply as MenuSource;
  } catch {
    menuSignal.value = [];      // empty menu (null would keep the skeleton)
  }
}

function followSession(): void {
  if (isAuthenticatedSignal.value) {
    void loadMenu();
    return;
  }
  menuSignal.value = null;
}

/** For useEffect in root.tsx. Returns the cleanup. */
export function startAppInit(): () => void {
  void loadCompany();
  return effect(followSession);
}
```

**`root.tsx`**

```tsx
import { useEffect } from "react";
import { SharedWebUiProvider, SkeletonShell } from "shared-lib-web";
import { App } from "./app.tsx";
import { startAppInit } from "./app-init/app-init.service.ts";
import { config } from "./config.ts";

const RUN_ONCE: never[] = [];
const startFallback = <SkeletonShell />;

export function Root() {
  useEffect(startAppInit, RUN_ONCE);
  return (
    <SharedWebUiProvider type="spa" config={config} loadingFallback={startFallback}>
      <App />
    </SharedWebUiProvider>
  );
}
```

**`app.tsx`** — one component: the sign-in screen, or the layout with the page of `?page=...`.
The keys of `PAGES` are the `href`s of the backend menu.

```tsx
import { useSignals } from "@preact/signals-react/runtime";
import { Fragment, type ReactElement } from "react";
import { PageNotFound, PermissionDenied, SkeletonPage, UserMenu, authUserSignal, endSession, isAuthenticatedSignal, navigationLoadingSignal, screenAccessSignal, useCurrentPage } from "shared-lib-web";
import { AppLayout, AuthLayout } from "shared-lib-web/layout";

const PAGES: Record<string, ReactElement> = {
  "/": <DashboardPage />,
  "/profiles": <UserPage />,
};
const notFound = <PageNotFound />;
const denied = <PermissionDenied />;
const pageLoading = <SkeletonPage />;

function handleLogout(): void {
  endSession();
}

/** Skeleton while the menu loads (without a menu every page is allowed), denied without read permission, else the page. */
function readAllowedPage(pageElement: ReactElement): ReactElement {
  if (navigationLoadingSignal.value) {
    return pageLoading;
  }
  return screenAccessSignal.value.read ? pageElement : denied;
}

export function App() {
  useSignals();
  const page = useCurrentPage();
  if (!isAuthenticatedSignal.value) {
    return <AuthLayout><LoginPage /></AuthLayout>;
  }
  const user = authUserSignal.value;
  const pageElement = PAGES[page] ?? notFound;
  const allowedPage = readAllowedPage(pageElement);
  const userMenu = <UserMenu name={user?.name ?? ""} email={user?.email} onLogout={handleLogout} />;
  return (
    <AppLayout headerEnd={userMenu}>
      <Fragment key={page}>{allowedPage}</Fragment>
    </AppLayout>
  );
}
```

**Sign in** — call your login API (the server sets the token cookie), then start the session:

```ts
import { AppHttp, ShowToast, readErrorMessage, startSession, translate, type AuthUser } from "shared-lib-web";

export async function handleLoginSubmit(values: LoginType): Promise<void> {
  try {
    const reply = await AppHttp.Post<{ data: AuthUser }>(`${API_BASE_URL}/auth-login`, values);
    startSession(reply.data, values.remember);
  } catch (error) {
    const fallback = translate("login.failed");
    const message = readErrorMessage(error, fallback);
    ShowToast(message, "error");
  }
}
```

Working apps: `example-basic/` (one language, no branches), `example/` (everything), `example-mfe/` (shell + microfrontends).

---

## 3. Configuration (`UiConfig`)

| Key | Type | Use |
| --- | --- | --- |
| `appNameKey` | `string` (required) | Prefix of every storage key (`ORG-LANG`, `ORG-THEME`) and of the `window.env` names (`REACT_APP_ORG_API_BASE_URL`). Use the same key in a shell and all its MFEs. |
| `companyDetails` | signal (required) | Company / brand reply: app name, logos, favicon, theme name, languages. See [11](#11-company-details-and-brand). Set `{}` on an error. |
| `isAppNameHidden` | `boolean` | `true` shows only the logo (no app name next to it). Default `false`. |
| `supportLanguages` | signal | The language list. Optional: the `locales` of the company details also fill it. See [12](#12-languages-and-translations). |
| `branches` | signal | The branches of the signed-in user. Fill it after sign in, before the menu. See [10](#10-branches). |
| `menuNavigation` | signal | The menu of the signed-in user. `null` = skeleton, `[]` = empty menu. See [9](#9-menu-and-navigation). |
| `locale` | `(code) => Promise<LocaleModule>` or signal | Loads the texts of one language. See [12](#12-languages-and-translations). |
| `defaultLanguage` | `string` | First-visit language. Default: the browser language when listed, else `"en-US"`. |
| `theme` | `() => Promise<CustomThemesModule>` or signal | The company theme JSON (light + dark). See [13](#13-themes-light--dark). |
| `layout` | `LayoutConfig` | Layout settings (below). |
| `homePath` | `string` | Page shown when the address has no page; used by the logo. Default `"/"`. |
| `http` | `HttpConfig` | Backend settings for `AppHttp` and the session (below). |
| `branchLabel` | `string` | Title of the branch switcher (translation key or text). Default `"ui.branch"`. |
| `adminTenant` | `string` | Tenant that is the admin app. `readAppKind()` / `appKindSignal` give `"admin"` for it and the tenant value for any other tenant. Default `"core"`. |
| `colors` | `ColorConfig` | Colours of actions, the selected menu entry and headings (below). Default `secondary` / `accent` / `primary`. |

**Signals in the config.** `companyDetails`, `supportLanguages`, `branches`, `menuNavigation` (and optionally `locale`,
`theme`) are signals **you** fill from your API. The library never calls these APIs itself. `null` = not here yet; a
reply (`{ data: [...] }` or the plain list / object) is shown at once; a new value replaces the old one.

**`LayoutConfig`** (`config.layout`)

| Key | Default | Use |
| --- | --- | --- |
| `defaultLayout` | `"aside"` | `"app"` or `"aside"` when the user has not picked a layout yet (see [layout choice](#layout-choice)). |
| `menuMode` | `"sidebar"` | `"sidebar"` (left menu, collapses to an icon rail) or `"megamenu"` (top bar with full-width panels). The user's pick is saved. |
| `showMenu` | `true` | Show the menu at start. Change it later with `setMenuVisible()`. |
| `isSidebarCollapsible` | `true` | Allow collapsing the desktop sidebar to an icon rail. |
| `headerSettings` | `"inline"` | `"inline"`: language and theme switchers in the header. `"menu"`: one ⚙ button that opens the settings dialog. |
| `showLayoutChoice` | `true` | Show "App layout / Aside layout" in the settings dialog. |
| `showUserDetails` | `true` | Show the user details card (name, mobile number, role, email) at the top of the settings dialog. Needs a signed-in user. |
| `userDetailFields` | all | Fields of that card, in order: `["name", "mobile", "role", "email"]`. |
| `toastPosition` | `"top-end"` | `ToastPosition`: `"top-start"`, `"top-center"`, `"top-end"`, `"bottom-start"`, `"bottom-center"`, `"bottom-end"`. |
| `showScrollToTop` | `true` | Show the scroll-to-top button on long pages. |
| `pageParam` | `"page"` | Query parameter that holds the page: `?page=profiles`. |
| `pageMode` | `"query"` (spa) / `"path"` (shell) | `"query"` = `/?page=profiles`, `"path"` = `/profiles` (the server must answer every path with `index.html`). |

**`HttpConfig`** (`config.http`)

| Key | Use |
| --- | --- |
| `baseUrl` | API base URL (`"https://api.example.com/api"` or `"/api"`). `window.env.REACT_APP_<KEY>_API_BASE_URL` wins. |
| `logoutUrl` | Where the browser goes after `endSession()`. |
| `signoutUrl` | `endSession()` POSTs here first, so the server can expire the HttpOnly token cookie. |
| `regenerateUrl` | JWT regenerate service (GET, replies `{ token }` or `{ data: { token } }`). An expired token is renewed before a request. |
| `tokenKey` | Name of the token key. Default `"TOKEN"`. |
| `tokenCookie` | Cookie that holds the token. Default `"<APPNAMEKEY>-<tokenKey>"`, then `"<tokenKey>"`. |
| `credentials` | Cookie mode of requests: `"include"` (default), `"same-origin"` or `"omit"`. |
| `headers` | Extra headers sent with every request. |
| `loadUrl` | Base of option lists for `AppHttp.Load(id)` (GET `${loadUrl}/${id}`). Default `"/load"`. |
| `showProgress` | Show the top progress bar during requests. Default `true`. |
| `otp` | `OtpConfig` for `OtpModal`: `{ sendUrl, verifyUrl, resendSeconds?, length? }`. See [18](#otp-modal). |

**Colours** (`config.colors`)

The library components use three colour roles. Every field is optional:

```ts
colors: { action: "secondary", selected: "accent", heading: "primary" }   // these are the defaults
```

| Role | Used by | Default |
| --- | --- | --- |
| `action` | buttons (`TypeButton` without `action`; ghost and link buttons use it for the text), clickable icons (`TypeIcon` with `onPress`), the icon buttons of the header (theme, settings, language, branch, menu) | `secondary` |
| `selected` | the selected menu entry (sidebar, mega menu, rail flyout, language and branch lists) and the chosen option in the settings dialog | `accent` |
| `heading` | `HeadLayout` title, `TypeModal` and `TypeDrawer` titles, `PageNotFound` and `PermissionDenied` titles, the section headings of the settings dialog | `primary` |

Each role takes one of `"primary"`, `"secondary"`, `"accent"`, `"base"`, `"neutral"`, `"success"`, `"error"`, `"warning"`,
`"info"` (`ThemeColor`). A colour set on one component wins: `<TypeButton action="error" />`, `<TypeIcon color="error" />`.
For your own components, `readColors(config)` returns ready-to-use classes: `button`, `actionText`, `selectedSurface`,
`menuSelected` (put it on a DaisyUI `menu` list), `selectedButton` and `heading`.

---

## 4. App types: spa, shell, mfe

Pass the type to the provider: `<SharedWebUiProvider type="spa" | "shell" | "mfe">`.

| Type | Use | Pages |
| --- | --- | --- |
| `"spa"` (default) | A normal single app: layouts, menu, login. | `?page=profiles` |
| `"shell"` | The root app that hosts microfrontends. It owns login, menu, branches and brand. | `/profiles` |
| `"mfe"` | A microfrontend inside a shell: page content only, no `AppLayout`. Menu, branches, `homePath` and `branchLabel` are not used. | set `layout.pageMode: "path"` like the shell |

```tsx
// shell
<SharedWebUiProvider type="shell" config={shellConfig} loadingFallback={<SkeletonShell />}>
  <ShellLayout />   {/* AppLayout or AsideLayout + the element the MFEs mount into */}
</SharedWebUiProvider>

// mfe
<SharedWebUiProvider type="mfe" config={mfeConfig} loadingFallback={<SkeletonPage />}>
  <FormsPage />
</SharedWebUiProvider>
```

**Permissions belong to the shell.** An `"mfe"` has no menu, so inside it `screenAccessSignal`, `canAccess()` and
`isAccessDenied()` always allow. The shell has the menu: in its single-spa `activeWhen`, mount an MFE only when
`canAccessPath("read", path)` is true (and not while `navigationLoadingSignal` is true), and show `<PermissionDenied />`
in its place when `screenAccessSignal.value.read` is false. See `example-mfe/shell/src/mfe.ts` and `shell.tsx`.

All copies of the library on one page share the session, theme, language, menu mode and layout choice: a sign in inside
an auth MFE signs the shell in too, and a theme change in the shell changes every MFE. Use the **same `appNameKey`**
everywhere. `readPageFromLocation(location)` gives the page of an address for single-spa `activeWhen`.

**An MFE uses what the shell saved first** and calls the API only for what is missing (for example when it runs alone):

| Value | Saved copy | Not saved |
| --- | --- | --- |
| Company details | `readSavedCompanyDetails()` | GET the company details |
| Theme JSON | `readThemePair()`, but only when its entry names belong to the company theme: `readCompanyThemeName(details)` is `"org"`, entries are `"org"` / `"org-…"` | GET the theme JSON of that theme |

A saved pair with other names belongs to another company theme (for example after a tenant change): load the theme
again instead of using it. See `example-mfe/*/src/app-init/app-init.service.ts`.

---

## 5. Provider and hooks

### `SharedWebUiProvider`

| Prop | Use |
| --- | --- |
| `config` | The `UiConfig` (required). |
| `type` | `"spa"` (default), `"shell"` or `"mfe"`. |
| `loadingFallback` | Shown while the first language file loads (for example `<SkeletonShell />`). |
| `children` | Your app. |

The provider already renders `ToastContainer`, `TopProgress`, `MediaViewer` and the settings dialog: do not render them
again. It also restores the session, applies the saved theme and language, follows the address bar, keeps tabs and
MFEs in sync and closes the top overlay on Escape.

### `useUi()`

```ts
const { t, locale, direction, theme, themeMode, isDarkTheme, isReady, languages, config, changeLanguage, changeTheme, toggleTheme } = useUi();
```

| Field | Use |
| --- | --- |
| `t(key, params?)` | Translate a key: `t("user.name")`, `t("welcome", { name })`. |
| `locale` | Current language code, `"en-US"`. |
| `direction` | `"ltr"` or `"rtl"`. |
| `theme` | Current `data-theme` (`"org-dark"`, `"dark"` ...). |
| `themeMode` / `isDarkTheme` | `"light"` / `"dark"`, and `true` in dark mode. |
| `isReady` | `true` when the language file has loaded. |
| `languages` | The `LanguageOption[]` offered in the switchers. |
| `config` | The `UiConfig`. |
| `changeLanguage(code)` / `changeTheme(mode)` / `toggleTheme()` | Switch and save. |

`useUi()`, `useCurrentPage()` and `useQueryParam()` already subscribe the component to signals: do **not** also call
`useSignals()` in that component. A component that reads a signal directly (`isAuthenticatedSignal.value`) and uses
none of these hooks calls `useSignals()` from `@preact/signals-react/runtime`.

### Lower level

| Export | Use |
| --- | --- |
| `ThemeProvider`, `TranslationProvider` (`loadingFallback`), `UiContext` | Parts of `SharedWebUiProvider`. Only for an own provider. |
| `setAppConfig(config)` / `readAppConfig()` | Give `AppHttp` / `AppStorage` the config before the provider renders (scripts, tests). |

---

## 6. Pages without a router

There is no router. The current page lives in the address (`?page=profiles` or `/profiles`) and changes with the
History API: no redirect, no reload. Never add `react-router-dom`.

```tsx
const page = useCurrentPage();               // "/profiles" (re-renders on change)
const userId = useQueryParam("userId");      // "42" or undefined (re-renders on change)

openPage("/profiles");                       // shows the page: removes the old page's params, closes menus, scrolls up
openPage("/profiles", { userId: "42" });     // ?page=profiles&userId=42
openPage("/profiles", {}, { isKeepingOtherParams: true, isReplace: true });

setQueryParam("userId", id);                 // add / change one param ("" / null / undefined removes it)
setQueryParams({ userId: id, mode: "edit" }, { isReplace: true });
removeQueryParam("userId");

<PageLink page="/profiles" activeClassName="menu-active">{t("nav.profiles")}</PageLink>
```

Keep drawer / popup state in the URL (`setQueryParam("userId", id)`), so a refresh or a shared link reopens it.

| Export | Use |
| --- | --- |
| `openPage(page, extraValues?, options?)`, aliases `navigate`, `route` | Show a page. `OpenPageOptions`: `isReplace`, `isKeepingOtherParams`. |
| `PageLink` | `<a>` that opens a page. Props: `page`, `className`, `activeClassName`, `isExact`, `title`, `label` (aria-label). |
| `isPageActive(page, currentPage, isExact)` | `true` when a link page is the current page (or its parent). |
| `useCurrentPage()` / `readCurrentPage()` | The current page, in components / in handlers. |
| `useQueryParam(key)` / `readQueryParam(key)` / `readQueryParams()` | Query params, in components / in handlers. |
| `setQueryParam(key, value, options?)`, `setQueryParams(values, options?)`, `removeQueryParam(key, options?)` | Change params. `QueryParamOptions`: `isReplace`. |
| `readPageParam()` | Name of the page param (`"page"`). |
| `buildPageHref(page)` | `href` of a page: `"/?page=profiles"` or `"/profiles"`. |
| `buildPagePath(page)` | Path of a page in path mode: `"/profiles"`. |
| `buildQueryHref(values, pathname?)` | Full `href` with changed params, for links. |
| `buildQueryString(values)` | `"?a=1&b=2"` from the current params changed by `values`. |
| `isPathPageMode()` | `true` when pages are paths (`/profiles`). |
| `readPageFromLocation(location)` | The page of any `Location` / `URL` (for single-spa `activeWhen`). |
| `toPagePath("profiles")` / `toPageParamValue("/profiles")` | `"/profiles"` / `"profiles"`. |

---

## 7. Session and sign in

The token lives in a **cookie** set by the server; the library does not store it. "Signed in" means a user was saved
with `startSession()` (sessionStorage). A refresh keeps the session.

```ts
startSession(user, isRemembered);   // after the login API answered; isRemembered saves REMEMBER_ME (to pre-tick the box)
endSession();                       // log out: POST signoutUrl, clear storage (preferences kept), go to logoutUrl
endSession([BRANCH_ID], false);     // keep BRANCH_ID and stay on the page

isAuthenticatedSignal.value;        // true when signed in
authUserSignal.value;               // AuthUser { id, email, name, mobile, pic, persona, roles } or null
```

| Export | Use |
| --- | --- |
| `startSession(user, isRemembered?)` | Sign in: saves the `AuthUser`. |
| `endSession(keepKeys?, isRedirect?)` | Log out (see above). |
| `restoreSession()` | Reads a saved session. Done by the provider. |
| `isAuthenticatedSignal`, `authUserSignal` | Signed in? Who? |
| `readAccessToken()` | The token from a readable cookie (`""` for an HttpOnly cookie, which is still sent). |
| `readTokenKey()`, `AUTH_USER_KEY` | Token key name, user storage key. |
| `redirectToLogoutUrl()` | Go to `http.logoutUrl` without clearing anything. |
| `startSessionSync()`, `handleSessionEvent(event)` | Sign in / out across library copies (shell + MFEs). Started by the provider. |
| `readCookie(name)`, `readJwtToken()` | Read a cookie; the JWT used for `Authorization`. |

**Token from `window.env`.** When `window.env.REACT_APP_<KEY>_AUTH_JWT_TOKEN` is set, the provider signs the user in
with it at load time, once per page (shell and MFEs together):

1. **The token is decoded at once.** `authUserSignal` is its user (`id` from `id` / `userId` / `sub`, `email`, `name`,
   `mobile`, `pic`, `persona`, `roles`), and the user details are saved in storage (sessionStorage): `AUTH_USER` = the
   user, `SESSION_INFO` = all claims. A different user saved earlier is replaced.
2. **The token is exchanged.** It is sent to `http.regenerateUrl`; the server sets the new token in the cookie, and the
   session starts again with the new token's claims. Requests made meanwhile wait. Skipped when the same user is already
   signed in (a refresh in the same tab). If it fails, the user is signed out.
3. **The menu follows the user.** Load the menu with the user's `persona` / `roles`; `screenAccessSignal` comes from that
   menu (see [8](#8-permissions)).

The token itself is never saved. Without `http.regenerateUrl` the user is still signed in from the token, but the token
is not exchanged (a warning is logged). A token that is not a JWT is logged and not used. After a log out, the same
page does not sign in from the token again. Related exports: `exchangeEnvToken()` (run by the provider),
`resetEnvTokenExchange()` (tests), `buildUserFromPayload(claims)` (claims → `AuthUser`), `AUTH_JWT_TOKEN_ENV`
(`"AUTH_JWT_TOKEN"`).

```js
window.env = { REACT_APP_ORG_AUTH_JWT_TOKEN: "<jwt>" };   // and config.http.regenerateUrl, so the token is exchanged
```

---

## 8. Permissions

Each menu item carries `{ read, create, update, delete }` (missing = `true`). The current page's permissions are in
`screenAccessSignal`; pages that are not in the menu get `FULL_ACCESS`. They come only from the menu signal you pass as
`config.menuNavigation` (for example `navSignal`) and the current page — never from storage. While the menu is not
loaded yet (or is empty) every page gets `FULL_ACCESS`, so show a skeleton while `navigationLoadingSignal` is `true`
and check `read` after that — otherwise a page the user may not read shows (and starts its requests) until the menu
arrives. This matters most with `AUTH_JWT_TOKEN`, where the user is signed in before the menu is loaded.

```tsx
// app.tsx: skeleton while the menu loads, then the read check
function readAllowedPage(pageElement: ReactElement): ReactElement {
  if (navigationLoadingSignal.value) {
    return <SkeletonPage />;
  }
  return screenAccessSignal.value.read ? pageElement : <PermissionDenied />;
}

const canSave = canAccess("update");
<TypeButton label={t("save")} type="submit" disabled={!canSave} />

function handleDeleteClick(): void {
  if (isAccessDenied("delete")) {   // shows a warning toast when not allowed
    return;
  }
  openDeleteConfirm();
}
```

| Export | Use |
| --- | --- |
| `screenAccessSignal` | `{ read, create, update, delete }` of the current page. |
| `canAccess(action)` | `true` when allowed on the current page. `ScreenAction` = `"read" \| "create" \| "update" \| "delete"`. |
| `isAccessDenied(action)` | `true` (and a warning toast) when **not** allowed. |
| `canAccessPath(action, page)` | Same check for another page. |
| `findNavItemByPath(items, page)` | The menu item of a page. |
| `FULL_ACCESS` | All four permissions `true`. |

---

## 9. Menu and navigation

Put your menu API reply in the `menuNavigation` signal after sign in (`null` first = skeleton; `[]` on an error).
Each item's `href` is the page key in your `PAGES` map. Adding a page = a menu entry in the backend + one `PAGES` entry.

```json
{ "data": [
  { "id": "ADMIN_ROOT", "name": "Root", "children": [
    { "id": "dash", "name": "Dashboard", "nameLang": { "fr-FR": "Tableau de bord" }, "href": "/dashboard",
      "icon": "layout-dashboard", "priority": 1, "read": true, "update": false },
    { "id": "people", "name": "People", "type": "group", "priority": 2, "children": [
      { "id": "users", "name": "Users", "href": "/profiles", "icon": "users", "permissions": { "delete": false } }
    ] }
  ] }
] }
```

- Groups named `Root` or with an id ending in `_ROOT` are flattened (their children move to the top level).
- Items are sorted by `priority`; `active: false` and `read: false` items are hidden.
- `icon` is a lucide name in any case (`layout-dashboard`, `LayoutDashboard`). `nameLang` wins over `name`.
- Permissions may be an object (`permissions`) or flat flags (`read`, `create`, `update`, `delete`).

| Export | Use |
| --- | --- |
| `setMenu(reply, options?)` | Show a menu reply without the config signal. `MenuOptions`: `rootMenuIds` (`["ADMIN_ROOT"]`), `isRootFlattened` (default `true`). |
| `setMenuLoading()` / `clearMenu()` | Menu skeleton / remove the menu (log out). |
| `setNavigation(items)` / `setNavigationLoading(isLoading)` | Set `NavItem[]` directly / skeleton on-off. |
| `setMenuVisible(isVisible)` / `toggleMenuVisible()` | Hide / show the whole menu at runtime (full-screen pages, kiosk). |
| `changeNavigationMode(mode)` | `"sidebar"` or `"megamenu"` (saved). |
| `toggleSidebar()` / `closeSidebar()` | Open / close the drawer on small screens. |
| `toggleSidebarCollapsed()` | Collapse / expand the desktop rail (saved). |
| `closeAllMenus()` | Close drawer, mega menu and rail flyout. |
| `filterVisibleNavigation(items)` | Only the items the user may read. |
| `findNavTrail(items, page)` | Breadcrumb chain: `[Settings, Profile]`. |
| `isNavItemActive(item, page)`, `isPathMatch(navPath, page)` | Active-item checks. |
| `readNavLabel(item)` | Visible label of a `NavItem` in the current language. |
| `toNavigation(reply, options?)` | Menu reply → `NavItem[]` (what `setMenu` shows). |
| `toNavItems(menus)`, `toNavItem(menu)` | Backend menus → `NavItem`s. |
| `readMenuRows(reply)`, `readMenuPermissions(menu)` | The list inside a reply; permissions of a menu row. |
| `flattenRootMenus(menus, options?)`, `isRootMenu(menu, options?)`, `unwrapRootMenu(menus, rootId)` | Root group handling. |
| `sortActiveMenus(menus)`, `compareMenuPriority(a, b)` | Active menus sorted by priority. |

`NavItem`: `{ id, labelKey, labelLang?, descriptionKey?, path?, icon?, permissions?, children? }`.

---

## 10. Branches

When the user works in one of several branches (stores), put the branch reply in the `branches` signal **after sign in
and before the menu request**. The switcher appears in the header and the settings dialog; every request then sends
`x-branch-id`.

```ts
branchSignal.value = await AppHttp.Get(`${MS_URLS.sor}/load/BRANCH`);   // config.branches: branchSignal
```

Rows: `{ id, name, nameLang?, isDefault?, disabled?, active?, priority? }` (also `branchId`, `branchName`, `label`,
`default`, `isDisabled`). Selection: the saved branch, else `isDefault`, else the first one that is not disabled.

| Export | Use |
| --- | --- |
| `setBranches(reply)` | Show branches without the config signal. |
| `setBranch(id, name?)` / `clearBranch()` / `readBranchId()` | Select / clear / read the branch (`endSession` clears it). |
| `branchIdSignal`, `branchNameSignal`, `branchesSignal` | Selected id, name, and the `BranchOption[]` list. |
| `BranchSwitcher` | The switcher (already in `Header`). Title: `config.branchLabel`, default `DEFAULT_BRANCH_LABEL` (`"ui.branch"`). |
| `readBranchName(branch)` | Branch name in the current language. |
| `toBranchOptions(reply)`, `findBranch(list, id)`, `pickBranch(list, savedId)` | Reply → options, find one, pick the start one. |
| `handleBranchSelect(event)` | Click handler for own switcher buttons with `data-value={branch.id}`. |

---

## 11. Company details and brand

The company details reply sets the app name (header, sidebar, login, browser tab), the logos, the favicon, the theme
name and the language list. Put it in the `companyDetails` signal (or call `setCompanyDetails(reply)`).

```json
{ "data": { "appName": "Org Admin", "companyName": "Org Inc.", "logoUrl": "https://.../logo.svg",
  "logoDarkUrl": "https://.../logo-dark.svg", "faviconUrl": "https://.../favicon.ico", "theme": "org",
  "locales": [{ "id": "en-US", "name": "English" }, { "id": "ar-SA", "name": "العربية", "dir": "rtl" }] } }
```

Missing `appName` → `appNameKey`; missing logo → none; `logoDarkUrl` is used on dark themes. `isAppNameHidden: true`
shows the logo only. The details are saved in localStorage so MFEs can read them with `readSavedCompanyDetails()`.

| Export | Use |
| --- | --- |
| `companyDetailsSignal` | The current `CompanyDetails` (`null` = not here yet), for example for `companyName` in a footer. |
| `setCompanyDetails(reply)` | Set the details by hand. |
| `readCompanyDetails(reply)` | `CompanyDetails` from `{...}` or `{ data: {...} }`. |
| `readSavedCompanyDetails()` | The details saved by the shell / last load, or `null`. |
| `readCompanyThemeName(details)` | `theme`, else `tenant`, else `DEFAULT_COMPANY_THEME` (`"default"`). |
| `isCompanyPending(details)` | `true` while the details have not arrived. |
| `readAppNameLabel(config, details)` | The app label (`""` while pending). |
| `readLogoUrl(isDarkTheme, details)` | The logo URL for the theme. |
| `AppBrand` | Logo + app name, linked to the home page. Props: `className`, `nameClassName`. |

---

## 12. Languages and translations

### Texts per language (`config.locale`)

Pick one way:

```ts
// 1. One JSON file per language: src/locales/en-US.json
function loadLocale(code: string): Promise<LocaleModule> {
  return import(`./locales/${code}.json`);
}
locale: loadLocale,

// 2. Several files per language: src/locales/en-US/nav.json -> "nav.*", src/locales/en-US/root.json -> top-level keys
const localeFiles = import.meta.glob("./locales/*/*.json");
locale: loadLocaleGroups.bind(null, localeFiles),

// 3. From an API
async function loadLocale(code: string): Promise<LocaleModule> {
  const reply = await AppHttp.GetShared(`${MS_URLS.sor}/locale-lang`, { lang: code });
  return unwrapData(reply) as LocaleModule;
}

// 4. A signal you fill: the library lists the codes it needs in requestedLocalesSignal
export const localeSignal = signal<LocaleBundle | null>(null);
locale: localeSignal,

export function startLocaleFill(): () => void {
  return fillLocaleBundle(localeSignal, loadLocale);   // loads every requested code into the signal
}
useEffect(startLocaleFill, RUN_ONCE);                   // in root.tsx
```

### Locale JSON

```json
{
  "REQUIRED": "This field is required",
  "welcome": "Hello {{name}}",
  "nav": { "dashboard": "Dashboard" },
  "user": { "name": "Name", "email": "Email" },
  "ui": { "logout": "Log out", "noData": "No data found" }
}
```

- Keys are `"key"` or `"group.key"` — **one level of nesting only**; deeper keys are never shown
  (`findDeepLocaleKeys(messages)` lists them).
- `t("welcome", { name: "Asha" })` fills `{{name}}`.
- A missing key falls back to `defaultLanguage` (else `en-US`), then the built-in English texts
  (`DEFAULT_UI_MESSAGES`), then the key itself — so plain text can also be passed to `t()`.
- Translate the library's `ui.*` keys and the `dff-util` `ConstKeys` your validation uses (flat top-level keys like
  `REQUIRED`). Keep the same keys in every language file.

### Language list and switching

The list comes from the `locales` of the company details, the `supportLanguages` signal, or `setLanguages(reply)`.
Rows: `{ code | id | key, name | label, flag?, direction | dir?, isDefault?, active?, disabled?, priority? }`.
With one language no switcher is shown. Start language: saved choice → `defaultLanguage` → browser language → `en-US`.
`ar`, `he`, `fa` and `ur` are right-to-left automatically (`<html dir>` and `lang` are set for you).

```ts
await changeLanguage("fr-FR");      // loads the texts, sets lang / dir, saves the choice
const label = trans(row.nameLang, row.name);   // backend text in the current language
```

| Export | Use |
| --- | --- |
| `changeLanguage(code)` | Switch language (saved). |
| `translate(key, params?)` | `t()` outside components. |
| `trans(record, fallback?)` | Pick the current language from `{ "en-US": "...", "fr-FR": "..." }` (`TranslationRecord`, `TranslationType`). |
| `interpolate(text, params)` | Fill `{{name}}` placeholders. |
| `lookupMessage(messages, key)` | Find a key in one messages object. |
| `LanguageSwitcher` | Language dropdown (in `Header` / `AuthLayout` already). Prop `isFullName` shows "English" instead of "EN". |
| `setLanguages(reply)` | Show a language list without the config signal. |
| `toLanguageOptions(reply)`, `toLanguageOption(row)`, `readLanguageRows(reply)`, `readDefaultLanguageCode(reply)` | Language reply helpers. |
| `resolveDirection(code, languages)`, `findLanguageOption(languages, code)`, `RTL_LANGUAGE_CODES` | Direction helpers. |
| `readBrowserLanguageCodes()`, `matchLanguageCode(browserCodes, languages)`, `readBrowserLanguage()` | Browser language. |
| `readDefaultLanguage(config)`, `readFallbackLanguage(config)`, `readStartLanguageCandidates(config)`, `DEFAULT_LANGUAGE` (`"en-US"`) | Which language is used. |
| `loadLocaleMessages(code)`, `unwrapLocaleModule(module)` | Load / unwrap one language's texts. |
| `loadLocaleGroups(files, code)`, `readLocaleFilePath(path)`, `ROOT_LOCALE_GROUP` (`"root"`) | Several files per language. `LocaleFileLoader`, `LocaleGroupFiles`. |
| `fillLocaleBundle(signal, loader)`, `requestedLocalesSignal`, `LOCALE_WAIT_MS` | Locale signal (way 4). `WritableLocaleBundleSignal`. |
| `findDeepLocaleKeys(messages)`, `MAX_KEY_PARTS` (`2`) | Check a locale file. |
| `DEFAULT_UI_MESSAGES` | The built-in English `ui.*` texts (a list of the keys to translate). |

---

## 13. Themes (light / dark)

The user picks **Light** or **Dark** (settings dialog, `ThemeSwitcher`, `changeTheme("dark")`); the first visit follows
the browser. Which light / dark theme is shown comes from the company theme:

1. The theme name is `readCompanyThemeName(details)`: company `theme`, else `tenant`, else `"default"`.
2. `config.theme` (a function or a signal) gives the theme JSON. The entries named `org` or `org-<anything>` form the
   pair; `isDark` tells dark from light.
3. No company theme, no pair or an error → DaisyUI `light` / `dark` (errors are logged).

```json
[
  { "name": "org-light", "isDark": false, "variables": { "color-base-100": "oklch(100% 0 0)", "color-primary": "oklch(55% 0.15 249)" } },
  { "name": "org-dark",  "isDark": true,  "variables": { "color-base-100": "oklch(13% 0.03 262)", "color-primary": "oklch(70% 0.15 249)" } }
]
```

`variables` are DaisyUI theme variables (with or without `--`): `color-base-100/200/300`, `color-base-content`,
`color-primary(-content)`, `color-secondary(-content)`, `color-accent(-content)`, `color-neutral(-content)`,
`color-info/success/warning/error(-content)`, `radius-selector`, `radius-field`, `radius-box`, `size-selector`,
`size-field`, `border`, `depth`, `noise`. The applied pair is saved and shown at once on the next load.

**Styling rule:** use DaisyUI semantic classes only (`bg-base-100`, `text-base-content`, `btn-primary`, `text-error`).
Never `bg-white`, `text-gray-*` or `dark:` classes — they ignore the theme.

| Export | Use |
| --- | --- |
| `changeTheme(mode)` / `toggleTheme()` | Switch light / dark (saved). |
| `ThemeSwitcher` | Light / dark toggle (in `Header` / `AuthLayout` already). |
| `themeModeSignal`, `isDarkThemeSignal`, `themeSignal`, `themePairSignal`, `DAISYUI_THEME_PAIR` | Mode, dark?, current `data-theme`, active pair names, the DaisyUI pair. |
| `THEME_MODES`, `isThemeMode(value)`, `readDefaultThemeMode()`, `readInitialThemeMode()`, `applySavedThemeMode()` | Mode helpers. |
| `setCustomThemes(json)` | Set the theme JSON by hand. |
| `customThemesSignal`, `isThemeListReadySignal` | The theme JSON as a list; `false` until `config.theme` answered. |
| `readThemePair()` | The saved pair (same JSON as received) or `null` — an MFE uses it instead of calling the API when its entry names belong to the company theme. |
| `findThemePair(themes, name)` | `{ light, dark }` (`ThemePair`) of a company theme, or `null`. |
| `applyThemePair()`, `loadConfigTheme(config)`, `followConfigTheme(config)` | Run by the provider; call `applyThemePair()` to re-apply. |
| `buildCustomThemeCss(theme, name?)`, `isValidCustomTheme(theme)`, `toCustomThemeList(json)`, `unwrapThemesModule(module)` | Theme JSON helpers. |

---

## 14. Layouts (`shared-lib-web/layout`)

Optional. Pick one: a ready layout (`AppLayout` / `AsideLayout` + `AuthLayout`), the parts in your own layout, or
none (build everything from the main entry).

```tsx
import { AppLayout, AsideLayout, AuthLayout } from "shared-lib-web/layout";

<AuthLayout><LoginPage /></AuthLayout>                                   // signed out
<AppLayout headerEnd={<UserMenu ... />}>{page}</AppLayout>               // header + sidebar / mega menu
<AsideLayout sidebarUser={<UserMenu isInSidebar ... />}>{page}</AsideLayout>   // no header, side menu only
```

`AppLayout` and `AsideLayout` wrap the page in `Suspense` (fallback `SkeletonPage`), `AuthLayout` in `Suspense`
(fallback `SkeletonForm`). Give each page `key={page}` so its state resets when the page changes.

### `AppLayout`

| Prop | Use |
| --- | --- |
| `headerEnd` | Content at the end of the header, for example `<UserMenu />`. |
| `headerMenu` | Own menu in the header (any React content), shown instead of the mega menu bar. |
| `headerMenuPosition` | `"left"` (after the brand), `"center"` (default) or `"right"` — `HeaderMenuPosition`. |
| `sidebarUser` | User block at the bottom of the sidebar: `<UserMenu isInSidebar ... />` (name, then the selected branch, or the email when there are no branches). |
| `sidebarFooter` | Content at the bottom of the sidebar (version, links). |
| `showHeader` | Default `true`. |
| `showSidebar` | Default: the menu visibility (`isMenuVisibleSignal`). |
| `header` / `sidebar` | Replace the library header / sidebar content with your own (the small-screen drawer still works). |
| `footer` | Content below the page. |

Tip: when the user sits in the sidebar on desktop, hide the header copy:
`<div className={isDesktopSidebarSignal.value ? "lg:hidden" : undefined}>{userMenu}</div>`.

### `AsideLayout`

No header and no mega menu; the sidebar is always there (an icon rail on small screens).
Props: `sidebarUser`, `sidebarFooter`, `showSettings` (⚙ button in the sidebar, default `false`), `showSidebar`,
`sidebar`, `footer`.

### `AuthLayout`

Centered card with the brand and the language / theme switchers. Prop: `children` (the login / register page).

### Layout choice

The settings dialog can let the user pick **App layout** or **Aside layout** (`layout.showLayoutChoice`). Read the
choice and render the matching layout:

```tsx
if (layoutChoiceSignal.value === "aside") {
  return <AsideLayout sidebarUser={sidebarUser}>{content}</AsideLayout>;
}
return <AppLayout headerEnd={headerEnd} sidebarUser={sidebarUser}>{content}</AppLayout>;
```

| Export (main entry) | Use |
| --- | --- |
| `layoutChoiceSignal` | `"app"` or `"aside"` (`LayoutChoice`). |
| `changeLayoutChoice(choice)` | Pick and save; the shell and every MFE follow. |
| `applySavedLayoutChoice()`, `toLayoutChoice(value, default?)` | Read the saved choice / validate a value. |

### Parts for your own layout

| Export | Use |
| --- | --- |
| `Header` | Top bar: brand, menu button, mega menu, branch / language / theme switchers. Props: `endContent`, `startContent`, `menu`, `menuPosition` (`DEFAULT_HEADER_MENU_POSITION` = `"center"`), `showMenuButtons`, `showSwitchers`, `isStandalone` (always show the brand when there is no library `Sidebar`). |
| `Sidebar` | Brand, menu, user, collapse button. Props: `footer`, `showBrand`, `user`, `showCollapseButton`, `tools` (for example `<SettingsMenu isInSidebar />`). |
| `SidebarNav` | Only the menu list (skeleton while loading). Props: `isAlwaysShown`, `isAlwaysExpanded`, `className`. |
| `SidebarCollapseButton` | Collapse / expand button for the desktop rail. Prop: `className`. |
| `MegaMenuBar`, `MegaMenuPanel` | The mega menu bar and its full-width panel (already in `Header`). |
| `RailFlyout`, `RailTooltip` | Group flyout and tooltips of the collapsed rail (render once next to the sidebar). |
| `DRAWER_ID` | id of the DaisyUI drawer checkbox (`<label htmlFor={DRAWER_ID}>` opens it). |

```tsx
<aside className="w-64 bg-base-100"><SidebarNav isAlwaysExpanded /></aside>
<Header isStandalone endContent={userMenu} />
```

Layout state signals: `isDesktopSidebarSignal` (a sidebar belongs on desktop now), `isMenuVisibleSignal`,
`isSidebarOpenSignal` (drawer open), `isSidebarCollapsedSignal` (rail), `isRailEverywhereSignal`, `isAsideLayoutSignal`
(an `AsideLayout` is on screen — set it to `true` in an MFE without a shell header), `isSmallScreenSignal` (below
1024px), `navigationModeSignal`.

---

## 15. Page blocks

From the main entry. They give every page the same spacing and sticky header.

| Export | Use |
| --- | --- |
| `HeadLayout` | Sticky page header. Props: `title`, `actions` (buttons on the end side), `children` (extra row: tabs, filters), `isBelowHeader` (default `false`), `isFullWidth` (default `true`), `className`. |
| `ArticleLayout` | A page section (title, filters) — not sticky. |
| `ContentLayout` | A card for a form or details. |
| `GridLayout` | A section for a table. |
| `FloatLayout` | Floating corner area for an add button (`TypeButton isIconOnly`). |

`ArticleLayout`, `ContentLayout`, `GridLayout` and `FloatLayout` take `children` and `className` (`SectionLayoutProps`).

```tsx
<HeadLayout
  title={t("user.editTitle")}
  actions={<><TypeButton label={t("ui.cancel")} action="ghost" onPress={closeUserForm} /><TypeButton label={t("save")} type="submit" form="user-form" /></>}
/>
<ContentLayout>
  <form id="user-form" onSubmit={onSubmit}>...</form>
</ContentLayout>
<FloatLayout><TypeButton label={t("user.add")} icon="Plus" isIconOnly onPress={openUserForm} /></FloatLayout>
```

---

## 16. Form controls

All form controls are react-hook-form controllers. Common props (`TypeFieldProps`):

| Prop | Use |
| --- | --- |
| `control` | `control` from `useForm()`. |
| `name` | Field name. |
| `label` | Visible label (already translated). |
| `rules` | Validation rules — use `dff-util` `ConstKeys` as messages and `RegExp` / `SharedRegExp` as patterns. |
| `error` | Optional error; default: the field's own error. |
| `hint` | Help text under the field. |
| `disabled`, `className` | |

| Control | Form value | Extra props |
| --- | --- | --- |
| `TypeInput` | `string` | `type` (`"text"`, `"email"`, `"password"`, `"number"` ...), `placeholder`, `autoComplete`, `size` |
| `TypeTextArea` | `string` | `placeholder`, `rows` (default 4) |
| `TypeSelect` | option `key` | `options: OptionType[]`, `placeholder` (`false` hides the empty choice), `size` |
| `TypeSwitch` | `boolean` | `isCheckbox` (checkbox look instead of a toggle) |
| `TypeCheckbox` | `boolean` | — |
| `TypeDate` | `"YYYY-MM-DD"` (or `"YYYY-MM-DDTHH:mm"`) | `isDateTime`, `min`, `max` |
| `TypeTime` | `"HH:mm"` (or `"HH:mm:ss"`) | `granularity`: `"hour"`, `"minute"` (default), `"second"` (`TimeGranularity`) |
| `TypeOtp` | `string` | `length` (default 6), `isLabelHidden` |
| `TypeList` | `string[]` (multiple) or `string` (single) | `options`, `selectionMode` (`"multiple"` default / `"single"`), `heightClassName` |
| `TypeLang` | `TranslationType` `{ "en-US": "...", "fr-FR": "..." }` | `type` (`"text"` / `"textarea"`), `isTranslatable` (translate buttons, default `true`) |
| `TypeUpload` | `File`, `File[]` or `null` (`UploadValue`) | see [uploads](#file-upload) |

Markdown controls (`import { TypeMdx, TypeMdv, TypeLangMd } from "shared-lib-web/markdown"`):

| Control | Use | Extra props |
| --- | --- | --- |
| `TypeMdx` | Markdown editor field (`string`) | `height` (default 300), `preview` (`"edit"`, `"live"`, `"preview"`) |
| `TypeLangMd` | Markdown editor per language (`TranslationType`) | `height` (default 220), `isTranslatable` |
| `TypeMdv` | Markdown viewer (not a form field) | `text`, `textByLanguage`, `className` |

Build props with a **top-level builder function** (no `useMemo`, no inline objects), and submit with a top-level
handler:

```ts
// user.form.ts
function buildEmailProps(control: Control<UserType>, t: TranslateFunction): TypeInputProps<UserType> {
  return { control: control, name: "email", type: "email", label: t("user.email"), rules: userValidation.email };
}

export function useUserForm() {
  const { t } = useUi();
  const form = useForm<UserType>({ defaultValues: userDefaults });
  const emailProps = buildEmailProps(form.control, t);
  const onSubmit = form.handleSubmit(handleUserSave);
  return { emailProps, onSubmit };
}
```

```tsx
// user.form.tsx
<form id="user-form" onSubmit={onSubmit}>
  <TypeInput {...emailProps} />
</form>
```

Helpers: `readOptionLabel(option, languageCode)` (option text in a language), `formatDateInputValue(date, isDateTime)`
(Date → input text). Show a `TypeLang` value with `trans(value, fallback)` or `<TypeMdv textByLanguage={value} />`.

### File upload

`TypeUpload` (form field) and `TypeUploadBox` (controlled: `name`, `label`, `value`, `onChange`, `errorText`,
`disabled`, `className`) share `UploadOptions`:

| Option | Use |
| --- | --- |
| `fileType` | Allowed types: `"csv"`, `["png", "jpg"]`, `"application/pdf"`, `"image/*"`. |
| `maxSize` | Max size per file: `10` (= 10 MB), `"500KB"`, `"10MB"`. |
| `isMultiple`, `totalSize` | Several files and their combined limit. |
| `icon`, `title`, `subtitle`, `buttonLabel` | Drop zone look and texts. |
| `showFileList` | List the picked files (default `true`). |
| `fileExtra(file, index)` | Extra content per file row (a top-level function). |
| `onError(message)` | Called when a file is refused. |

```tsx
<TypeUpload control={control} name="avatar" label={t("user.avatar")} fileType={["png", "jpg"]} maxSize="2MB" />
```

```ts
const files = readUploadFiles(values.avatar);                       // File[]
const saved = await uploadToSignedUrl(files[0], uploadUrl, downloadUrl);   // dff-util FileType
```

---

## 17. Buttons, icons, menus and filters

### `TypeButton`

| Prop | Use |
| --- | --- |
| `label` | Text (already translated); the aria-label when `isIconOnly`. |
| `action` | `ButtonAction`: `"primary"`, `"secondary"`, `"accent"`, `"base"`, `"neutral"`, `"info"`, `"success"`, `"warning"`, `"error"`, `"ghost"`, `"link"`. Not set: the action colour of `config.colors` (`"secondary"`). |
| `icon` | lucide icon name (`"Save"`). |
| `onPress` | Click handler (not needed for `type="submit"`). |
| `type` | `"button"` (default), `"submit"`, `"reset"`. |
| `form` | id of the `<form>` when the button sits outside it (for example in `HeadLayout`). |
| `dataValue` | A value for the handler: read it with `readDataValue(event)`. |
| `isLoading`, `disabled`, `isOutline`, `isIconOnly`, `isBlock`, `size` (`ControlSize`: `"xs"`, `"sm"`, `"md"`, `"lg"`), `className`, `autoFocus`, `isOverlayClose` | |

Pass values to handlers through `data-value`, not inline arrows:

```tsx
<TypeButton label={t("ui.edit")} icon="Pencil" isIconOnly dataValue={user.id} onPress={handleEditClick} />
```

```ts
export function handleEditClick(event: MouseEvent<HTMLButtonElement>): void {
  const userId = readDataValue(event);
  openUserForm(userId);
}
```

### `TypeIcon`

All icons go through `TypeIcon` (lucide names in any case: `"Users"`, `"layout-dashboard"`; unknown names show
`FALLBACK_ICON`). Props: `name`, `size`, `className`, `title`, `onPress` / `onClick` (makes it a button), `disabled`,
`color` (`ThemeColor`). A clickable icon uses the action colour of `config.colors` (`"secondary"`) unless you set `color`.
Never import lucide components or another icon set directly. `IconName` is the type of an icon name.

```tsx
<TypeIcon name="Users" />
<TypeIcon name="Pencil" size={16} title={t("user.edit")} onPress={handleEditClick} />
```

### `TypeDropdown`

Menu button. Props: `label`, `items: OptionType[]` (`key`, `label`, `icon`), `onSelect` (read the key with
`readDataValue(event)`), `icon`, `isIconOnly`, `align` (`"start"` / `"end"`), `isTop`, `className`.

### `TypeSearch` and `TypeFilter`

```tsx
<TypeSearch name="userSearch" label={t("ui.search")} onSearch={handleUserSearch} />   // Enter / button
<TypeSearch name="userSearch" label={t("ui.search")} value={text} onChange={handleSearchChange} />   // live
<TypeFilter label={t("user.role")} options={roleOptions} value={role} onChange={handleRoleChange} />
```

```ts
export function handleUserSearch(event: FormEvent<HTMLFormElement>): void {
  const text = readSearchText(event);
  setQueryParam("q", text);
}
```

`TypeSearch` props: `name`, `label`, `value`, `onChange`, `onSearch`, `className`. `TypeFilter` props: `label`,
`options`, `value`, `onChange`, `allLabel` (`false` hides "All"), `size` (default `"sm"`), `className`.

---

## 18. Overlays: modal, drawer, confirm, OTP

Overlays are controlled by your own signals (or a query param). Escape and a backdrop click close them.

```tsx
<TypeModal isOpen={isOpen} title={t("user.details")} onClose={closeUserModal} size="lg" footer={footerButtons}>...</TypeModal>
<TypeDrawer isOpen={isOpen} title={t("user.editTitle")} subTitle={user.email} actions={drawerActions} onClose={closeUserDrawer}>...</TypeDrawer>
<TypeConfirm isOpen={isConfirmOpen} title={t("user.deleteTitle")} message={t("user.deleteText")} tone="error"
  isLoading={isDeleting} onConfirm={handleUserDeleteConfirm} onCancel={closeUserDeleteConfirm} />
```

| Component | Props |
| --- | --- |
| `TypeModal` | `isOpen`, `onClose`, `title`, `children`, `footer`, `size` (`ModalSize`: `"sm"`, `"md"` default, `"lg"`, `"xl"`, `"2xl"`, `"4xl"`, `"full"`), `isCloseHidden`, `className` |
| `TypeDrawer` | `isOpen`, `onClose`, `title`, `subTitle`, `actions`, `children`, `side` (`DrawerSide`: `"start"` / `"end"` default), `size` (`DrawerSize`: `"sm"`, `"md"`, `"lg"` default, `"xl"`) |
| `TypeConfirm` | `isOpen`, `title`, `message`, `confirmLabel`, `cancelLabel`, `tone` (`"primary"` default, `"error"`, `"warning"`), `isLoading`, `onConfirm`, `onCancel` |

### OTP modal

1. Set the services in `config.http.otp`:

```ts
otp: {
  sendUrl: `${MS_URLS.sor}/otp-send`,      // POST { userid }        -> { data: { message, oid, uid } }
  verifyUrl: `${MS_URLS.sor}/otp-verify`,  // POST { otp, oid, uid } -> { data: { message, oid, uid } }
  resendSeconds: 180,                      // optional, default 180 (DEFAULT_OTP_RESEND_SECONDS)
  length: 6,                               // optional, default 6 (DEFAULT_OTP_LENGTH)
},
```

2. Render `<OtpModal />` **once** (it is not mounted by the provider) and open it; the code is sent on open:

```tsx
export function handleEmailVerified(result: OtpVerifiedResult): void {
  // result = { oid, uid, otp }
}

export function verifyEmail(): void {
  openOtpModal({ userId: email, title: t("login.otpTitle"), onVerified: handleEmailVerified, onCancel: handleOtpCancel });
}

<OtpModal />
```

`OtpOpenOptions`: `userId` (sent as `userid`, shown in the dialog), `title`, `message`, `onVerified`, `onCancel`.

Other OTP exports (for an own dialog): `closeOtpModal()`, `cancelOtpModal()`, `otpSendCall()`, `handleOtpResend()`,
`handleOtpVerify(values)`, `stopOtpResendCountdown()`, `formatOtpCountdown(seconds)` (`125` → `"2:05"`),
`readOtpConfig()`, `readOtpLength()`, `OTP_FORM_ID`, and the signals `otpModalSignal`, `otpSessionSignal`,
`otpIsSendingSignal`, `otpIsVerifyingSignal`, `otpResendSecondsSignal`. Types: `OtpModalState`, `OtpSession`,
`OtpFormType`, `OtpVerifiedResult`.

---

## 19. Tables and data views

### `TypeTable` — a simple table

```tsx
const columns: TableColumn<UserRow>[] = [
  { key: "name", headerKey: "user.name" },
  { key: "role", headerKey: "user.role", render: renderRoleBadge },
];

<GridLayout>
  <TypeTable rows={rows} columns={columns} rowKey="id" isLoading={isLoading} onRowClick={handleRowClick} />
</GridLayout>
```

```ts
export function handleRowClick(event: MouseEvent<HTMLTableRowElement>): void {
  const userId = readRowKey(event);
  setQueryParam("userId", userId);
}
```

Props: `rows`, `columns` (`key`, `headerKey`, `render?`, `className?`), `rowKey`, `isLoading`, `emptyKey`
(default `"ui.noData"`), `onRowClick`, `className`.

### `TypeDataView` — virtualized table, list or cards

Backed by TanStack Table + Virtual. Columns are TanStack `ColumnDef<Row>[]` (`meta.className` styles a column).

```tsx
const columns: ColumnDef<User>[] = [
  { accessorKey: "name", header: "Name", size: 240 },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "age", header: "Age", meta: { className: "text-right" } },
];

// All data in the browser: the view sorts, filters and pages it.
<TypeDataView data={users} columns={columns} rendering="client" initialState={{ sorting: [] }} height={400} />

// Server data: data = the current page; you handle paging / sorting.
<TypeDataView
  data={rows} columns={columns} rowCount={total} getRowId={readUserId}
  pagination={pagination} onPaginationChange={setPagination}
  sorting={sorting} onSortingChange={setSorting}
  loading={isLoading} onRowClick={openUser}
/>
```

**Layouts** (`layout`, type `TypeDataViewLayout`). Leave it out for a table on desktop and cards below 768px.

| Value | Shows |
| --- | --- |
| `"rows"` | Table rows; the only layout with headers, sort arrows and checkboxes. |
| `"list"` | Full-width DaisyUI list rows (`renderListItem`; mark the growing child with `list-col-grow`). |
| `"grid-column"` | Cards in one horizontal strip. |
| `"grid-row"` | Equal-height cards in a vertical grid. |
| `"masonry-row"` | Cards in vertical lanes, each as tall as its content. |
| `"masonry-column"` | Cards in horizontal lanes. |

```tsx
<TypeDataView layout="grid-row" lanes={3} minCardWidth={280} estimateSize={380} data={rows} columns={columns} renderCard={renderProductCard} />
```

**Props**

| Group | Props |
| --- | --- |
| Data | `data`, `columns`, `getRowId` (needed for selection across pages), `rendering` (`"server"` default / `"client"`), `rowCount`, `initialState` |
| Look | `layout`, `lanes`, `minCardWidth` (default 260), `renderCard`, `renderListItem`, `height` (px, CSS value, `"fill"` default, `"auto"`), `estimateSize`, `overscan`, `stickyHeader` (default `true`), `className`, `tableClassName` (`"table-zebra table-sm"`), `getRowClassName` |
| Paging | `pagination`, `onPaginationChange`, `pageSizeOptions` — leave `pagination` out to scroll all rows |
| Sorting | `sorting`, `onSortingChange` — sorting is on only when one of them is passed |
| Filtering | `enableGlobalFilter`, `globalFilter`, `onGlobalFilterChange`, `enableColumnFilters`, `columnFilters`, `onColumnFiltersChange` |
| Columns | `showColumnsMenu` (default `true`), `columnVisibility`, `onColumnVisibilityChange`, `enableColumnPinning`, `columnPinning`, `onColumnPinningChange`, `enableColumnResizing` |
| Selection | `enableRowSelection` (boolean or per-row function), `enableMultiRowSelection`, `rowSelection`, `onRowSelectionChange`, `onSelectedRowsChange` (selected rows of the current page) |
| Events | `onRowClick`, `onEndReached` + `endReachedThreshold` (infinite scroll: append to `data`; do not pass `loading` while appending) |
| States | `loading`, `skeletonCount`, `emptyMessage` (for example `<EmptyState />`) |
| Toolbar | `renderToolbar(table)` |
| Texts | `labels` — a part of `TYPE_DATA_VIEW_LABELS` (`TypeDataViewLabels`), for example `{ search: t("ui.search"), page: formatPageLabel }` |

---

## 20. Images and videos

```tsx
<TypeImage src={photoUrl} previewSrc={thumbUrl} alt={t("user.photo")} width={240} />
<TypeVideo src={videoUrl} poster={posterUrl} title={t("product.video")} className="aspect-video w-80 rounded-box" />
```

A skeleton shows while loading; a click opens the popup (`MediaViewer`, mounted by the provider).

| Export | Props / use |
| --- | --- |
| `TypeImage` | `src`, `alt`, `previewSrc`, `title`, `isPreviewable` (default `true`), `fit` (`MediaFit`: `"cover"` / `"contain"`), `className`, `width`, `height` (`MediaSize`: px number or CSS size) |
| `TypeVideo` | `src`, `title`, `poster`, `isPreviewable` (`false` plays inline), `className`, `width`, `height` |
| `openMediaPreview({ type, src, title, poster })` / `closeMediaPreview()` | Open / close the popup yourself (`MediaPreview`, `MediaType`: `"image"` / `"video"`). |
| `mediaPreviewSignal` | What the popup shows (`src: ""` = closed). |
| `buildMediaStyle(width, height)` | Inline style for dynamic sizes. |
| `MediaViewer` | The popup (already mounted). |

---

## 21. App parts and feedback

| Export | Use |
| --- | --- |
| `UserMenu` | Avatar menu. Props: `name`, `email`, `avatarUrl`, `items` (`UserMenuItem[]`: `id`, `labelKey`, `icon`, `path` or `onPress`), `onLogout` (shows "Log out"), `isInSidebar`, `showSettings` (default `true`). With `isInSidebar` the row's second line is the selected branch when the user has branches ([10](#10-branches)), else `email`; the open menu always shows the email. `readInitials("Asha Rao")` → `"AR"`. |
| `SettingsMenu` | ⚙ button for the settings dialog (language, theme, branch, menu mode, layout). Props: `showNavigationMode`, `isInSidebar`, `showLayoutChoice`. `openSettings()` / `closeSettings()` open it from code. |
| `LanguageSwitcher`, `ThemeSwitcher`, `BranchSwitcher`, `AppBrand` | See sections 10–13. |
| `ShowToast(message, type?, durationMs?)` | Toast; `type` `"info"` (default), `"success"`, `"warning"`, `"error"` (`ToastType`); `durationMs` 0 keeps it. Returns the id. |
| `removeToast(id)`, `clearToasts()`, `toastsSignal` | Remove toasts; the visible `ToastItem[]`. |
| `ToastContainer` | Shows the toasts (mounted by the provider). |
| `ShowProgress(isRunning)`, `TopProgress`, `progressSignal` | The thin top progress bar (`AppHttp` drives it; `TopProgress` is mounted by the provider). |
| `ScrollToTop`, `scrollToTop()` | Scroll-to-top button (in the layouts already; prop `positionClassName`) / scroll from code. |
| `PageLoader` | Centered spinner. |
| `EmptyState` | "No data" block. Props: `icon` (default `"Inbox"`), `titleKey`, `descriptionKey`, `action`, `className`. |
| `PermissionDenied`, `PageNotFound` | Full pages for no access / unknown page. |
| `ComingSoon`, `COMING_SOON_IMAGE` | Placeholder page: the "Under construction / Coming soon / Stay tuned!" picture, embedded as a base64 PNG with a transparent background, so it fits the light and the dark theme (no asset file). Props: `imageUrl` (your own picture; not given or `""` = the built-in one), `titleKey` (alt text, default `"ui.comingSoon"`), `imageClassName` (default `"w-full max-w-xl"`). `COMING_SOON_IMAGE` is the data URL for your own `<img src>`. |

```ts
const savedText = t("user.saved");
ShowToast(savedText, "success");

const errorText = readErrorMessage(error);
ShowToast(errorText, "error", 0);   // 0 = stays until closed
```

---

## 22. Skeletons

Loading placeholders. Use them as `Suspense` fallbacks or while data loads.

| Export | Shows |
| --- | --- |
| `SkeletonShell` | The whole signed-in screen (sidebar, top bar, page) — the provider's `loadingFallback`. |
| `SkeletonAuthForm` | A whole sign-in screen. Prop `fields` (default 2). |
| `SkeletonPage` | A page: a `SkeletonHead` bar, then a table (the layouts' fallback). Render it inside the page padding of `<main>`, like `HeadLayout`. |
| `SkeletonHead` | A `HeadLayout` bar: title on the start side, two buttons on the end side, same height and width. Prop `isFullWidth` (default `true`, like `HeadLayout`). |
| `SkeletonForm` | A form. Props `fields` (default 6), `showTextArea`, `showSubmit`. |
| `SkeletonTable` | A table. |
| `SkeletonCards` | Cards. Prop `count` (default 6). |
| `SkeletonDashboard` | A dashboard. |
| `SkeletonArticle` | An article / details page. |
| `SkeletonChat` | A chat. |
| `SkeletonMenu` | Menu rows. |
| `SkeletonFloat` | A floating button. |

```tsx
<Suspense fallback={<SkeletonAuthForm />}><LoginPage /></Suspense>
{isLoading ? <SkeletonForm fields={4} showTextArea={false} /> : <UserForm />}
```

---

## 23. HTTP (`AppHttp`)

Use `AppHttp` for every request (never `fetch` / your own HTTP helper). Every request sends `Authorization: Bearer
<token>` (when readable), `x-session-id`, `x-branch-id`, `config.http.headers`, the cookies, and shows the progress bar.
A path (`"/profile/search"`) gets the base URL; a full URL stays as it is.

```ts
const reply = await AppHttp.Get<UserResponse>(`${MS_URLS.main}/profile/search`, { page: 1 });
const saved = await AppHttp.Post<UserRow>(`${MS_URLS.main}/profile`, body);
await AppHttp.Put<UserRow>(`${MS_URLS.main}/profile`, id, body);       // PUT url/id
await AppHttp.Patch<UserRow>(`${MS_URLS.main}/profile`, body);
await AppHttp.Delete<ResponseType>(`${MS_URLS.main}/profile`, id);     // DELETE url/id
const countries = await AppHttp.Load<OptionResponse>("COUNTRY");       // GET `${http.loadUrl}/COUNTRY`
const langs = await AppHttp.GetShared(`${MS_URLS.sor}/load/LANG`);     // one request per page, shared by shell + MFEs
```

The type in angle brackets is only the compile-time result type (default `unknown`); the reply is not converted.

| Member | Use |
| --- | --- |
| `Get(url, params?, headers?)`, `Post(url, body, headers?)`, `Put(url, id, body)`, `Patch(url, body)`, `Delete(url, id, params?)` | JSON requests. |
| `GetShared(url, params?)` | GET once per page for data that is the same for everyone (languages, texts, themes, company). Not for user data. `clearSharedGetCache()` empties it. |
| `Load(id, params?)` | Option lists. Turn rows into options with `toOptionTypes(readResponseRows(reply))`. |
| `Media(url, params?)` | GET a file as a `Blob` (no progress bar). |
| `DownloadFile(url, params?, fileName?)` | Download and save a file. |
| `CloudUpload(uploadUrl, file)`, `uploadFile(uploadUrl, file)` | PUT a file to a signed URL. |
| `withProgress(promise)` | Show the progress bar while any promise runs. |
| `BaseUrl()`, `FullUrl(url)` | The base URL / the URL a request goes to. |
| `setHeader(name, value)`, `Headers()`, `RawHeaders()` | Add a header to every request (`""` removes it); read the headers. |

**Service URLs** belong to your project's `config.ts`, not to `AppHttp`. The examples build
`MS_URLS = { api, events, main, reports, sor, tms, util }` from `window.env.REACT_APP_<KEY>_MS_<NAME>_URL`, else
`${API_BASE_URL}/<key>-<service>`.

**Expired tokens.** With `http.regenerateUrl` set, a request first checks the token; an expired one is regenerated
once (shared by every waiting request and MFE). If the regenerate call fails the user is logged out.

| Export | Use |
| --- | --- |
| `uploadToSignedUrl(file, uploadUrl, downloadUrl)` | PUT to a signed URL and get a `FileType` (warns before leaving the page while it runs). |
| `ensureFreshToken()` | What every request does first. |
| `jwtRegenerateCall()`, `requestRegeneratedToken(sendToken?)`, `readRegenerateUrl()` | Regenerate by hand. |
| `sendSignoutRequest()`, `readSignoutUrl()` | The sign-out POST (`endSession` sends it). |
| `readHttpCredentials()` | The cookie mode in use. |
| `API_BASE_URL_ENV` (`"API_BASE_URL"`), `toAbsoluteUrl(url)`, `isHttpUrl(url)`, `joinUrl(base, path)` | URL helpers. |
| `readErrorMessage(error, fallback?)` | The backend message of a failed request. |
| `unwrapData(reply)` | `{ data: x }` → `x`. |
| `encryptPayload(value, key)`, `decryptResponse(envelope, key)`, `isEncryptedEnvelope(value)` | Encrypted bodies (`EncryptedEnvelope`: `{ iv, data }`). |

Types: `HttpParams`, `HttpHeaders`, and the `dff-util` envelope types re-exported here — `ResponseType`, `SearchType`,
`OptionType`, `FileType`, `JsonValueType`, `KeyValueType`, `OrderType`, `PersonaType`, `PubSubEventType`,
`RequestBodyType`, `RequestByCodeType`, `RequestByIdType`, `RequestByKeyType`, `RequestByNameType`,
`RequestByTypeType`, `RequestParamType`, `RequestQueryType`, `SessionInfo`, `SessionUser`.

---

## 24. Storage (`AppStorage`)

Use `AppStorage` with the key constants (never your own storage helper). Keys get the `appNameKey` prefix
(`ORG-BRANCH_ID`). Preferences live in localStorage (they survive log out); every other key lives in sessionStorage.

```ts
AppStorage.setData(BRANCH_ID, id);
const user = AppStorage.getData(AUTH_USER);        // StoredValue or null
const theme = AppStorage.getText(THEME);           // "" when missing
AppStorage.removeData(BRANCH_ID);
AppStorage.clearData();                            // log out: keeps the preferences (and keepKeys)
const apiUrl = AppStorage.envData("API_BASE_URL"); // window.env.REACT_APP_ORG_API_BASE_URL
```

Read storage inside functions, not at module load (the prefix comes from the config).

| Export | Use |
| --- | --- |
| `AppStorage` | `getData`, `getText`, `setData`, `removeData`, `clearData(keepKeys?)`, `cleanLocalStorage()`, `envData(key)`. |
| `readEnvData(appNameKey, key)` | Read `window.env` in `config.ts`, before the config exists. |
| `readEnvPrefix()`, `buildEnvPrefix(appNameKey)` | `"REACT_APP_ORG_"`. |
| `readAppStoragePrefix()`, `readPrefixedKey(key)` | `"ORG"`, `"ORG-TOKEN"`. |
| `isLocalStorageKey(key)`, `readLocalStorageKeys()` | Which keys are preferences. |

**Keys.** Preferences (localStorage): `LANG`, `THEME`, `THEME_DATA`, `COMPANY_DETAILS`, `LAYOUT_CHOICE`, `MENU_MODE`,
`SIDEBAR_COLLAPSED`, `REMEMBER_ME`, `REMEMBERED_EMAIL`. Session (sessionStorage): `AUTH_USER`, `SESSION_INFO`, `BRANCH_ID`, `BRANCH_NAME`,
`ACTIVE_SESSION_ID`. `TOKEN` is the default token key: it only names the token cookie (`"<APPNAMEKEY>-TOKEN"`); the token
is never saved in storage.

**Not used by the library:** `SCREEN_ACCESS`, `SCREEN_ACTION`, `NAV` (and `TRANS`, `DIR`, `OTP_ID`, `REGEN_EXPIRES_AT`).
They are exported as names only; the library never reads or writes them. Screen access comes from the menu signal
(`config.menuNavigation`, see [8](#8-permissions)), the menu from that signal, and a module's screen action from the
query params (`?userId=42&mode=edit`).
All keys in one object: `StorageKeys`; the localStorage list: `LOCAL_STORAGE_KEYS`. Other constants:
`DEFAULT_APP_STORAGE_PREFIX` (`"UI"`), `ENV_NAME_START` (`"REACT_APP_"`), `PREFERENCE_EVENT` and `SESSION_EVENT`
(window events used to keep library copies in sync).

---

## 25. Utilities

| Export | Use |
| --- | --- |
| `readDataValue(event)` | `data-value` of the element with the handler (`TypeButton dataValue`, `TypeDropdown`). |
| `readRowKey(event)` | Row key of a `TypeTable` row click. |
| `readSearchText(event)` | Text of a submitted `TypeSearch`. |
| `toOptionTypes(rows)`, `readResponseRows(reply)` | Backend rows → `OptionType[]` (`key`, `label`, `lang`; inactive rows skipped). |
| `readCountryOptions()`, `readTelCodeOptions(countryCodes?)`, `readTelCode("IN")`, `readLanguageOptions()` | Country, phone-code (`"+91"`) and language options from `dff-util` data. |
| `parseSizeToBytes(size)`, `formatBytes(bytes)`, `sumFileSizes(files)` | `"10MB"` → bytes, `1536` → `"1.5 KB"`. |
| `normalizeFileTypes(types)`, `isFileTypeAllowed(file, rules)`, `readFileExtension(name)`, `readFileIconName(file)` | File type checks (`FileTypeRules`). |
| `resolveLucideIcon(name)`, `isLucideIcon(name)`, `toLucideName(name)`, `FALLBACK_ICON` | Icon names (`"sliders-vertical"` → `"SlidersVertical"`). |
| `readSessionId()`, `resetSessionId()` | The tab's `x-session-id`. |
| `setLeaveGuard(isActive)` | Ask "Leave site?" while something runs (counted). |
| `SharedRegExp` | Patterns: `MOBILE_10`, `PERSON_NAME`, `ADDRESS_TEXT`, `UPPER_ALPHA_NUMERIC`, `EMAIL`, `URL`, `STRONG_PASSWORD`, `DATE_YYYY_MM_DD`, `TIME_HH_MM`, `UUID_V4`, `AMOUNT_DECIMAL`, `PERCENTAGE`, `IPV4`, `HEX_COLOR` and more. |
| `joinClassNames([...])` | Join class names, skipping empty values. |
| `goBackInHistory()`, `reloadPage()` | Browser back / reload. |
| `handleDocumentEscape(event)` | The page-wide Escape handler (started by the provider). |
| `isSignalSource(value)` | `true` for a signal / computed (`ValueSignal`). |
| `startPreferenceSync()`, `applySavedPreference(key)` | Keep theme / language / menu mode / layout in sync across tabs and MFEs (started by the provider). |

---

## 26. Signals reference

Read them in components (with `useSignals()` or one of the library hooks) or in handlers with `.value`.
Change state through the functions in the sections above, not by writing to these signals.

| Signal | Value |
| --- | --- |
| `uiConfigSignal`, `appTypeSignal` | The config; `"spa"` / `"shell"` / `"mfe"`. |
| `isAuthenticatedSignal`, `authUserSignal` | Signed in?; the `AuthUser`. |
| `screenAccessSignal` | Permissions of the current page. |
| `currentPageSignal`, `queryParamsSignal`, `pathnameSignal` | Current page; query params; path. |
| `localeSignal`, `directionSignal`, `languagesSignal` | Language code; `"ltr"` / `"rtl"`; the language list. |
| `translationSignal`, `fallbackTranslationSignal`, `isTranslationReadySignal`, `requestedLocalesSignal` | Loaded texts; texts loaded? ; codes asked of a locale signal. |
| `themeModeSignal`, `themeSignal`, `themePairSignal`, `isDarkThemeSignal`, `customThemesSignal`, `isThemeListReadySignal` | Theme state (see [13](#13-themes-light--dark)). |
| `companyDetailsSignal` | Company details. |
| `navigationSignal`, `navigationLoadingSignal`, `navigationModeSignal` | Menu items; skeleton on?; `"sidebar"` / `"megamenu"`. |
| `isMenuVisibleSignal`, `isSidebarOpenSignal`, `isSidebarCollapsedSignal`, `isDesktopSidebarSignal`, `isRailEverywhereSignal`, `isAsideLayoutSignal`, `isSmallScreenSignal`, `isSettingsOpenSignal` | Layout state. |
| `layoutChoiceSignal` | `"app"` / `"aside"`. |
| `branchesSignal`, `branchIdSignal`, `branchNameSignal` | Branches and the selected one. |
| `toastsSignal`, `progressSignal`, `mediaPreviewSignal` | Toasts; progress bar on?; media popup. |
| `otpModalSignal`, `otpSessionSignal`, `otpIsSendingSignal`, `otpIsVerifyingSignal`, `otpResendSecondsSignal` | OTP dialog state. |

---

## 27. Types reference

Every component also exports its props type (`TypeInputProps`, `AppLayoutProps`, `HeadLayoutProps` ...).

| Area | Types |
| --- | --- |
| Config | `UiConfig`, `LayoutConfig`, `HttpConfig`, `OtpConfig`, `AppType`, `PageMode`, `NavigationMode`, `ToastPosition`, `ColorConfig`, `ThemeColor`, `ColorClasses`, `ConfigSignal`, `ValueSignal` |
| Backend replies | `CompanyDetails`, `CompanySource`, `MenuAccessType`, `MenuResponseType`, `MenuSource`, `MenuOptions`, `LanguageRowType`, `LangResponseType`, `LangSource`, `BranchRowType`, `BranchResponseType`, `BranchSource`, `BranchOption` |
| Session / access | `AuthUser`, `ScreenPermissions`, `ScreenAccessType`, `ScreenAction` |
| Navigation / pages | `NavItem`, `OpenPageOptions`, `QueryParamOptions`, `QueryParamValues`, `LayoutChoice`, `HeaderMenuPosition` |
| Languages | `Direction`, `LanguageOption`, `LocaleMessages`, `LocaleModule`, `LocaleLoader`, `LocaleCodeLoader`, `LocaleBundle`, `LocaleFileLoader`, `LocaleGroupFiles`, `WritableLocaleBundleSignal`, `TranslationType`, `TranslationRecord`, `TranslateFunction`, `TranslateParams` |
| Themes | `Theme`, `ThemeMode`, `ThemePairNames`, `ThemePair`, `ThemesLoader`, `CustomTheme`, `CustomThemeEntry`, `CustomThemeMap`, `CustomThemes`, `CustomThemesModule` |
| Context | `UiContextValue`, `UiContextState` |
| Feedback | `ToastItem`, `ToastType` |
| Controls | `TypeFieldProps`, `ButtonAction`, `ControlSize`, `IconName`, `ModalSize`, `DrawerSide`, `DrawerSize`, `ListSelectionMode`, `LangInputType`, `TimeGranularity`, `TableColumn`, `TypeDataViewLayout`, `TypeDataViewLabels` |
| Files / media | `UploadOptions`, `UploadValue`, `FileTypeRules`, `MediaPreview`, `MediaType`, `MediaFit`, `MediaSize` |
| OTP | `OtpOpenOptions`, `OtpVerifiedResult`, `OtpSession`, `OtpFormType`, `OtpModalState` |
| HTTP / storage | `HttpParams`, `HttpHeaders`, `StoredValue`, `EncryptedEnvelope`, and the `dff-util` types listed in [23](#23-http-apphttp) |
| Component props | `SharedWebUiProviderProps`, `ThemeProviderProps`, `TranslationProviderProps`, `PageLinkProps`, `AppLayoutProps`, `AsideLayoutProps`, `AuthLayoutProps`, `HeaderProps`, `SidebarProps`, `SidebarNavProps`, `SidebarCollapseButtonProps`, `HeadLayoutProps`, `SectionLayoutProps`, `AppBrandProps`, `LanguageSwitcherProps`, `UserMenuProps`, `UserMenuItem`, `SettingsMenuProps`, `ScrollToTopProps`, `EmptyStateProps`, `ComingSoonProps`, `SkeletonHeadProps`, `SkeletonFormProps`, `SkeletonCardsProps`, `SkeletonAuthFormProps`, `TypeIconProps`, `TypeInputProps`, `TypeTextAreaProps`, `TypeSelectProps`, `TypeSwitchProps`, `TypeCheckboxProps`, `TypeDateProps`, `TypeTimeProps`, `TypeOtpProps`, `TypeListProps`, `TypeLangProps`, `TypeSearchProps`, `TypeFilterProps`, `TypeUploadProps`, `TypeUploadBoxProps`, `TypeImageProps`, `TypeVideoProps`, `TypeButtonProps`, `TypeDropdownProps`, `TypeModalProps`, `TypeDrawerProps`, `TypeConfirmProps`, `TypeTableProps`, `TypeDataViewProps`, `TypeMdxProps`, `TypeMdvProps`, `TypeLangMdProps` |

---

## Development

```bash
npm install
```

```bash
npm run verify
```

`verify` runs typecheck, code style, tests and the build. Code rules: [CODING_RULES.md](./CODING_RULES.md).
Agent guide: [.agent/skills/shared-lib-web-skill.md](./.agent/skills/shared-lib-web-skill.md).

## License

[MIT](./LICENSE)


## App kind and app ready

**App kind.** One app can serve several apps. `appKindSignal.value` is `"admin"` when the company details `tenant` is
`config.adminTenant` (default `"core"`), the tenant value for any other tenant, and `null` until the company details
arrive. Test with `isAdminKind(kind)`; do not compare with a client value. `SharedWebUiProvider` (types `spa` and `shell`)
saves it in localStorage (`APP_KIND`, kept on log out); a microfrontend reads it with `readSavedAppKind()` (`""` = not known yet).

**App ready.** Hold the app until what it needs is there (a selected store, a loaded profile ...). Each need registers a
condition (a function that reads signals, or a boolean signal); `isAppReadySignal` is true when all are true (and when none is registered).

```ts
registerAppReady("store", readIsStoreSelected);
isAppReadySignal.value;       // false until every condition is true
readAppReadyPending();        // names that still hold the app
unregisterAppReady("store");
```
