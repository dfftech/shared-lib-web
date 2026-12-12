# shared-lib-web

React 19 component library for DesignForFeature apps: provider, Type* form controls, layouts, i18n (RTL/LTR),
DaisyUI themes, Signals state, AppHttp / AppStorage. Built on `dff-util`. MIT license.

| Entry | What |
| --- | --- |
| `shared-lib-web` | provider, controls, components, signals, services, AppHttp, AppStorage |
| `shared-lib-web/layout` | optional app shell: `AppLayout`, `AsideLayout`, `AuthLayout` and parts |
| `shared-lib-web/markdown` | optional markdown controls (needs `@uiw/react-md-editor`) |
| `shared-lib-web/styles.css` | Tailwind source hint for the library classes |

## Install

```bash
npm install shared-lib-web dff-util react react-dom @preact/signals-react lucide-react react-hook-form @tanstack/react-table @tanstack/react-virtual
npm install -D tailwindcss daisyui @tailwindcss/vite
npm install @uiw/react-md-editor          # only for shared-lib-web/markdown
```

```css
/* src/index.css */
@import "tailwindcss";
@import "shared-lib-web/styles.css";
@plugin "daisyui" { themes: light --default, dark --prefersdark; }
```

```ts
// vite.config.ts — dff-util needs Node's global
export default defineConfig({ plugins: [react(), tailwindcss()], define: { global: "globalThis" } });
```

## TypeDataView

`TypeDataView` is a virtualized table, list or card view backed by TanStack Table. It supports client/server
rendering, sorting, filtering, paging, column controls, selection and infinite scroll.

```tsx
import { useMemo, useState } from "react";
import type { ColumnDef, PaginationState, RowSelectionState } from "@tanstack/react-table";
import { TypeDataView } from "shared-lib-web";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  age: number;
  active: boolean;
  overdue?: boolean;
}

const columns = useMemo<ColumnDef<User>[]>(
  () => [
    { accessorKey: "name", header: "Name", size: 240 },
    { accessorKey: "email", header: "Email" },
    { accessorKey: "role", header: "Role", enableSorting: false },
    { accessorKey: "age", header: "Age", meta: { className: "text-right" } },
  ],
  [],
);

// Client-side sorting and filtering.
<TypeDataView
  data={users}
  columns={columns}
  rendering="client"
  initialState={{ sorting: [] }}
  height={400}
/>

// Sorting and pagination call server handlers in server mode.
<TypeDataView
  data={rows}
  columns={columns}
  rowCount={total}
  pagination={pagination}
  onPaginationChange={setPagination}
  sorting={sorting}
  onSortingChange={setSorting}
  getRowId={(row) => row.id}
  loading={isLoading}
  onRowClick={(row) => open(row)}
/>

// Without pagination, all rows remain virtualized and no footer is shown.
<TypeDataView
  data={tenThousandRows}
  columns={columns}
  rendering="client"
  initialState={{ sorting: [] }}
  estimateSize={52}
/>
```

### Layouts

Leave `layout` out for an automatic table on desktop and masonry-row cards below 768px.

All supported `layout` values:

- `rows` - table rows; headers, sorting and selection
- `list` - full-width DaisyUI list rows
- `grid-column` - cards in a horizontal strip
- `grid-row` - equal-height cards in a vertical grid
- `masonry-row` - measured-height cards in vertical lanes
- `masonry-column` - measured-width cards in horizontal lanes

```tsx
<TypeDataView
  data={rows}
  columns={columns}
  renderCard={(row) => <ProductCard product={row} />}
/>

// lanes is the most columns: fewer show when the area is narrower than lanes x minCardWidth (default 260px).
<TypeDataView
  layout="grid-row"
  estimateSize={380}
  lanes={3}
  minCardWidth={280}
  data={rows}
  columns={columns}
  renderCard={(row) => <ProductCard product={row} />}
/>

<TypeDataView layout="rows" data={rows} columns={columns} />

<TypeDataView
  layout="list"
  data={rows}
  columns={columns}
  renderListItem={(row) => (
    <>
      <Avatar user={row} />
      <div className="list-col-grow">
        <div className="font-bold">{row.name}</div>
        <div className="text-xs opacity-60">{row.email}</div>
      </div>
      <button
        className="btn btn-sm"
        onClick={(event) => {
          event.stopPropagation();
          edit(row);
        }}
      >
        Edit
      </button>
    </>
  )}
/>
```

### Selection

Row ids enable selection to survive paging. `onSelectedRowsChange` reports the selected row objects on the
current page.

```tsx
const [selection, setSelection] = useState<RowSelectionState>({});

<TypeDataView
  data={rows}
  columns={columns}
  getRowId={(row) => row.id}
  enableRowSelection
  rowSelection={selection}
  onRowSelectionChange={setSelection}
  onSelectedRowsChange={(selected) => setSelectedRows(selected)}
  pagination={pagination}
  onPaginationChange={setPagination}
  rowCount={total}
/>
```

### Filtering, columns and appearance

```tsx
<TypeDataView
  data={rows}
  columns={columns}
  tableClassName="table-zebra table-sm"
  getRowClassName={(row) => (row.overdue ? "text-error" : "")}
  stickyHeader={false}
  skeletonCount={6}
  emptyMessage={<EmptyState />}
  labels={{
    search: "Buscar...",
    page: (current, total) => `Página ${current}/${total}`,
    selected: (count) => `${count} seleccionados`,
  }}
  renderToolbar={(table) => (
    <button className="btn btn-sm" onClick={() => table.resetColumnVisibility()}>
      Reset
    </button>
  )}
/>

<TypeDataView
  data={users}
  columns={columns}
  rendering="client"
  initialState={{ sorting: [] }}
  enableGlobalFilter
  enableColumnFilters
  enableColumnPinning
  enableColumnResizing
/>
```

### Infinite scroll and server inputs

Append rows to `data` for infinite scroll. Do not pass `loading` while appending, because loading replaces
the rows with skeleton placeholders.

```tsx
<TypeDataView
  data={items}
  columns={columns}
  rendering="client"
  loading={firstLoad}
  onEndReached={() => hasMore && loadNext()}
  endReachedThreshold={15}
/>

<TypeDataView
  data={rows}
  columns={columns}
  rowCount={total}
  pagination={pagination}
  onPaginationChange={setPagination}
  enableGlobalFilter
  globalFilter={search}
  onGlobalFilterChange={(value) => {
    setSearch(value);
    resetPage();
  }}
/>
```

## config.ts

```ts
import { loadLocaleGroups, type UiConfig } from "shared-lib-web";

export const MS_URLS = { main: "https://api.example.com/api/org-main", sor: "https://api.example.com/api/org-sor", util: "https://api.example.com/api/org-util" };   // see example/src/config.ts
const localeFiles = import.meta.glob("./locales/*/*.json");
// signals: const companySignal = signal<unknown>(null); ... then set them with the backend replies (see example/src/app-init)

export const config: UiConfig = {
  appNameKey: "ORG",                                   // storage ORG-TOKEN, env REACT_APP_ORG_API_BASE_URL
  isAppNameHidden: false,                             // true = logo only (no app name next to it)
  locale: loadLocaleGroups.bind(null, localeFiles),  // texts: a function (code) => import(...), or a signal
  // Backend data are SIGNALS the app fills (null = not here yet); the library never calls the backend itself.
  companyDetails: companySignal,        // REQUIRED. { appName, logoUrl, logoDarkUrl, faviconUrl, theme: "org" } (no appName / logo in config)
  // The languages are the "locales" of the company details (no languages key needed); supportLanguages: signal is optional.
  theme: themesSignal,                  // the theme JSON, see "Theme" below
  branches: branchSignal,               // after sign in, before the menu (x-branch-id)
  menuNavigation: navSignal,            // after sign in; null = menu skeleton, [] = empty menu
  layout: { menuMode: "sidebar", isSidebarCollapsible: true },
  http: {
    baseUrl: "https://api.example.com/api",
    logoutUrl: "/login",
    regenerateUrl: `${MS_URLS.sor}/jwt-regenerate`,   // optional: auto JWT regenerate
  },
};
```

### App name next to the logo
The brand (`AppBrand`) in the header, the sidebar and `AuthLayout` shows the logo and the app name. Set
`isAppNameHidden: true` in the config for the logo only (default `false`). The logo link keeps the app name as its
`aria-label`. `AppBrand` has no `isNameHidden` prop any more: the config value is the only switch.

### Theme (light / dark)
The user picks **Light** or **Dark** (settings dialog, `ThemeSwitcher` toggle, `changeTheme("dark")`); it is saved as
`<APPNAMEKEY>-THEME` = `"light"` / `"dark"`. First visit: the browser preference.
Which light / dark theme is shown comes from the company theme name and the theme JSON of `config.theme`
(a function or a signal; the examples GET `sor /content-load?query=theme.<name>` after the company details).
The name is `readCompanyThemeName(details)`: the company details `theme` (for example `"org"`), else `tenant`, else
`DEFAULT_COMPANY_THEME` (`"default"`):
```ts
// after GET sor/company-details (on an error: loadThemeFile(DEFAULT_COMPANY_THEME))
const themeName = readCompanyThemeName(readCompanyDetails(companyReply));  // "org" | tenant | "default"
const themeReply = await AppHttp.GetShared(`${MS_URLS.sor}/content-load`, { query: `theme.${themeName}` });
themesSignal.value = (unwrapData(themeReply) as CustomThemesModule | null) ?? [];   // config.theme: themesSignal
```
```json
[{ "name": "org-dark",  "isDark": true,  "variables": { "color-base-100": "oklch(13% 0.028 261.692)", "...": "..." } },
 { "name": "org-light", "isDark": false, "variables": { "color-base-100": "oklch(100% 0 0)", "...": "..." } }]
```
- The entries named `org` or `org-<anything>` belong to `"org"`; `isDark` picks the dark one, the other is light (both
  may be named `org`). They are written as `[data-theme="org-light"]` / `[data-theme="org-dark"]`.
- The two entries of the applied pair are saved in localStorage as `<APPNAMEKEY>-THEME_DATA` exactly as the theme JSON
  sent them (the same array: `[{ "name": "org-dark", "isDark": true, ... }, { "name": "org-light", ... }]`) every time it is applied
  (kept on log out). On the next load it is shown at once while the company details and the theme JSON load, then
  replaced by the fresh pair (set at init, in ThemeProvider before the first paint; `readThemePair()` gives that same JSON array, or `null` when DaisyUI is used). A final DaisyUI answer (not found, an error) removes it.
- No company details yet, or neither `theme` nor `tenant` and an empty theme JSON: DaisyUI `light` / `dark` (no log).
  A loader error, a missing light or dark entry, or an invalid name is logged (`console.error`) and DaisyUI
  `light` / `dark` are used. A saved value that is not light / dark (an old
  theme name) is logged and reset.
- `config.themes`, `customThemes`, `loadThemes`, `defaultTheme` and `darkThemes` were removed.
## App types

### spa — single app (pages in `?page=...`)

```tsx
import { SharedWebUiProvider, useCurrentPage, PageNotFound } from "shared-lib-web";
import { AppLayout, AuthLayout } from "shared-lib-web/layout";

export function Root() {
  return (
    <SharedWebUiProvider type="spa" config={config}>
      <App />
    </SharedWebUiProvider>
  );
}

export function App() {
  const page = useCurrentPage();
  if (!isAuthenticatedSignal.value) {   // import { isAuthenticatedSignal, PermissionDenied, screenAccessSignal } from "shared-lib-web"
    return <AuthLayout><LoginPage /></AuthLayout>;
  }
  const pageElement = PAGES[page] ?? <PageNotFound />;
  return <AppLayout><Fragment key={page}>{screenAccessSignal.value.read ? pageElement : <PermissionDenied />}</Fragment></AppLayout>;
}
```

### shell — hosts microfrontends (pages are paths: `/settings`)

```tsx
<SharedWebUiProvider type="shell" config={shellConfig}>
  <ShellLayout />          {/* AppLayout or AsideLayout (layoutChoiceSignal) + the MFE mount point */}
</SharedWebUiProvider>
```

The shell owns login, menu, branches and brand. `startSession` / `endSession` and the token regenerate are shared
with every MFE on the page.

### mfe — microfrontend inside a shell (page layouts only)

```tsx
<SharedWebUiProvider type="mfe" config={mfeConfig}>
  {screenAccessSignal.value.read ? <FormsPage /> : <PermissionDenied />}
</SharedWebUiProvider>
```

No menu, no `branches` / `menuNavigation`. Theme, language, session and token come from the shell.
See `example-mfe/`.

## Header menu

`AppLayout` (and `Header`) can show your own menu in the top bar. Pass any React content; it is shown instead of the
mega menu bar.

```tsx
<AppLayout headerMenu={<TopMenu />}>{page}</AppLayout>                            // center (default)
<AppLayout headerMenu={<TopMenu />} headerMenuPosition="left">{page}</AppLayout>  // after the brand
<AppLayout headerMenu={<TopMenu />} headerMenuPosition="right">{page}</AppLayout> // before the switchers / user

<Header menu={<TopMenu />} menuPosition="right" />                                // in an own layout
```

| Prop | Use |
| --- | --- |
| `headerMenu` / `Header menu` | own menu (any React content); not used when you pass an own `header` |
| `headerMenuPosition` / `Header menuPosition` | `"left"`, `"center"` (default) or `"right"` (`HeaderMenuPosition`) |

## HTTP — `AppHttp`

```ts
const rows = await AppHttp.Get(`${MS_URLS.main}/profile/search`, { page: 1 });
const saved = await AppHttp.Post(`${MS_URLS.main}/profile`, body);
await AppHttp.Put(`${MS_URLS.main}/profile`, id, body);
await AppHttp.Delete(`${MS_URLS.main}/profile`, id);
await AppHttp.Patch(`${MS_URLS.main}/profile`, body);
const langs = await AppHttp.GetShared(`${MS_URLS.sor}/load/LANG`);   // once per page (shell + MFEs)
const options = await AppHttp.Load("COUNTRY");                     // GET `${http.loadUrl}/COUNTRY`
const blob = await AppHttp.Media(`${MS_URLS.util}/files/${id}`);
await AppHttp.DownloadFile(`${MS_URLS.util}/report`, {}, "report.pdf");
await AppHttp.CloudUpload(signedUrl, file);
const file = await uploadToSignedUrl(file, uploadUrl, downloadUrl);
AppHttp.setHeader("x-custom", "value");
```

| Member | Use |
| --- | --- |
| `Get / Post / Put / Delete / Patch` | JSON requests with token, `x-session-id`, `x-branch-id` |
| `GetShared(url, params)` | GET once per page (shell + MFEs) |
| `Load(id, params)` | option lists |
| `Media / DownloadFile / CloudUpload / uploadFile` | files |
| `BaseUrl() / FullUrl(url)` | base URL / resolved URL |
| `Headers() / RawHeaders() / setHeader(name, value)` | headers |
| `withProgress(promise)` | shows the top progress bar |

### Typed HTTP replies

`Get`, `GetShared`, `Post`, `Put`, `Delete`, `Patch`, and `Load` accept a result type in angle brackets. The
generic controls the compile-time return type; it does not convert or validate the API reply at runtime.
Without a generic, the reply is `unknown`.

```ts
interface UserRow {
  id: string;
  name: string;
  email: string;
}

interface UserResponse {
  data: UserRow[];
  total: number;
}

const response = await AppHttp.Get<UserResponse>(
  `${MS_URLS.main}/profile/search`,
  { page: 1 },
);

const rows: UserRow[] = response.data;
const saved = await AppHttp.Post<UserRow>(`${MS_URLS.main}/profile/save`, body);
const updated = await AppHttp.Put<UserRow>(`${MS_URLS.main}/profile/save`, id, body);
await AppHttp.Delete<ResponseType>(`${MS_URLS.main}/profile`, id);
const loaded = await AppHttp.Load<UserResponse>("COUNTRY");
const shared = await AppHttp.GetShared<UserResponse>(`${MS_URLS.sor}/load/LANG`);
```

Use the existing envelope types when they match the backend:

```ts
import type {
  OptionType,
  RequestBodyType,
  RequestParamType,
  RequestQueryType,
  ResponseType,
  SearchType,
} from "shared-lib-web";

const reply = await AppHttp.Get<ResponseType>(url, params);
```

Available shared HTTP types include `FileType`, `JsonValueType`, `KeyValueType`, `OptionType`, `OrderType`,
`PersonaType`, `PubSubEventType`, `RequestBodyType`, `RequestByCodeType`, `RequestByIdType`,
`RequestByKeyType`, `RequestByNameType`, `RequestByTypeType`, `RequestParamType`, `RequestQueryType`,
`ResponseType`, `SearchType`, `SessionInfo`, and `SessionUser`.

### JWT regenerate

With `http.regenerateUrl` set, before every request: `JwtValid(token)` (dff-util) is false → one GET to
`regenerateUrl` (kept in the shared page cache, so all waiting requests and MFEs share it) → the new token
(`token` or `data.token`) is set in the cookie by the server; nothing is stored here. An error → `endSession()` (log out, goes to `http.logoutUrl`).
An invalid token with an empty `regenerateUrl` throws an error at the time of the call.

```ts
await ensureFreshToken();                    // what every AppHttp request does first
const token = await jwtRegenerateCall();     // the regenerate call itself (throws when no token)
const newToken = await requestRegeneratedToken(otherToken);  // sends otherToken, saves nothing (window.env token)
readRegenerateUrl(); readJwtToken();
```

HTTP helpers: `API_BASE_URL_ENV`, `toAbsoluteUrl`, `isHttpUrl`, `joinUrl`, `clearSharedGetCache`, `setAppConfig`, `readAppConfig`.
Types: `HttpParams`, `HttpHeaders`, `HttpConfig`.

## Session

The token is **cookie only**: the server sets it in a cookie and the browser sends it with every request. The library
never stores it (no sessionStorage `TOKEN`, no token signal). Signed in = a saved `AUTH_USER` / `SESSION_INFO`.
```ts
startSession(user, isRemembered);          // after login: saves AUTH_USER; the token stays in the cookie
restoreSession();                          // after a refresh: signed in again when AUTH_USER / SESSION_INFO is saved
endSession(keepKeys?, isRedirect?);        // logout (signoutUrl lets the server expire the cookie)
isAuthenticatedSignal.value; authUserSignal.value; readAccessToken();   // readAccessToken = readJwtToken (cookie)
```

Also: `startSessionSync`, `handleSessionEvent`, `redirectToLogoutUrl`, `readTokenKey`, `AUTH_USER_KEY`.

## Storage — `AppStorage`

```ts
AppStorage.setData(BRANCH_ID, id);   AppStorage.getData(TOKEN);   AppStorage.getText(THEME);
AppStorage.removeData(KEY);          AppStorage.clearData(keepKeys);   AppStorage.envData("API_BASE_URL");
```

Helpers: `readAppStoragePrefix`, `readPrefixedKey`, `readEnvData`, `readEnvPrefix`, `buildEnvPrefix`,
`isLocalStorageKey`, `readLocalStorageKeys`. Type: `StoredValue`.
Keys: `TOKEN`, `AUTH_USER`, `SESSION_INFO`, `SCREEN_ACCESS`, `SCREEN_ACTION`, `NAV`, `TRANS`, `DIR`, `LANG`, `THEME`,
`THEME_DATA`, `LAYOUT_CHOICE`, `MENU_MODE`, `SIDEBAR_COLLAPSED`, `REMEMBER_ME`, `OTP_ID`, `BRANCH_ID`, `BRANCH_NAME`,
`REGEN_EXPIRES_AT`, `ACTIVE_SESSION_ID`, `SESSION_EVENT`, `PREFERENCE_EVENT`, `StorageKeys`, `LOCAL_STORAGE_KEYS`.

### Token from `window.env`
`window.env.REACT_APP_<APPNAMEKEY>_AUTH_JWT_TOKEN` is **not** saved in sessionStorage. When the config is registered at
load time, `exchangeEnvToken()` sends it once to `config.http.regenerateUrl` (`Authorization: Bearer <env token>`) and
starts the session with the regenerated token from the reply (`{ token }` or `{ data: { token } }`):
- `startSession(user)`: signed in (`isAuthenticatedSignal`); the token itself stays in the cookie, it is not
  written to sessionStorage.
- `SESSION_INFO`: the decoded new token (`JwtDecode` from `dff-util`, no signature check).
- `AUTH_USER`: `id` (from `id`, `userId` or `sub`), `email`, `name`, `mobile`, `pic`, `persona`, `roles`.

It runs only when no session is saved yet (no `AUTH_USER` / `SESSION_INFO`, so not again after a refresh), once per page
for the shell and every MFE. Requests started meanwhile wait for it. A failed regenerate, a reply without a token or an
empty `regenerateUrl` is logged (`console.error`) and the app goes on signed out.
```js
window.env = { REACT_APP_ORG_AUTH_JWT_TOKEN: "<jwt>" };   // appNameKey "ORG"
// config.ts: http: { regenerateUrl: `${MS_URLS.sor}/jwt-regenerate` }
```
## Provider and hooks
| Export | Use |
| --- | --- |
| `SharedWebUiProvider` | `<SharedWebUiProvider type config>` root of every app |
| `useUi()` | `{ locale, theme, themeMode, isDarkTheme, direction, t, changeLanguage, changeTheme, toggleTheme }` |
| `useCurrentPage()`, `useQueryParam(name)` | current page / query param (re-render on change) |
| `ThemeProvider`, `TranslationProvider`, `UiContext` | lower-level providers |

## Signals

`uiConfigSignal`, `appTypeSignal`, `localeSignal`, `languagesSignal`, `directionSignal`, `translationSignal`,
`fallbackTranslationSignal`, `isTranslationReadySignal`, `themeSignal`, `themeModeSignal`, `themePairSignal`, `isDarkThemeSignal`,
`companyDetailsSignal`, `navigationSignal`, `navigationLoadingSignal`, `navigationModeSignal`, `isMenuVisibleSignal`,
`isSidebarOpenSignal`, `isSidebarCollapsedSignal`, `isDesktopSidebarSignal`, `isRailEverywhereSignal`,
`isAsideLayoutSignal`, `isSmallScreenSignal`, `isSettingsOpenSignal`, `pathnameSignal`, `currentPageSignal`,
`queryParamsSignal`, `progressSignal`, `toastsSignal`, `branchesSignal`, `branchIdSignal`, `branchNameSignal`,
`layoutChoiceSignal`, `screenAccessSignal`, `mediaPreviewSignal`, `requestedLocalesSignal`.

## Services

| Area | Exports |
| --- | --- |
| Pages (no router) | `openPage` (aliases `navigate`, `route`), `PageLink`, `isPageActive`, `buildPageHref`, `buildPagePath`, `buildQueryHref`, `buildQueryString`, `readCurrentPage`, `readPageParam`, `readQueryParam`, `readQueryParams`, `setQueryParam`, `setQueryParams`, `removeQueryParam`, `readPageFromLocation`, `isPathPageMode`, `toPagePath`, `toPageParamValue` |
| Language / i18n | `changeLanguage`, `translate`, `interpolate`, `lookupMessage`, `trans`, `readNavLabel`, `loadLocaleMessages`, `loadLocaleGroups`, `readLocaleFilePath`, `fillLocaleBundle`, `setLanguages`, `toLanguageOptions`, `toLanguageOption`, `readLanguageRows`, `readDefaultLanguageCode`, `resolveDirection`, `findLanguageOption`, `matchLanguageCode`, `readBrowserLanguage`, `readBrowserLanguageCodes`, `readDefaultLanguage`, `readFallbackLanguage`, `readStartLanguageCandidates`, `unwrapLocaleModule`, `findDeepLocaleKeys`, `DEFAULT_LANGUAGE`, `DEFAULT_UI_MESSAGES`, `RTL_LANGUAGE_CODES`, `ROOT_LOCALE_GROUP`, `LOCALE_WAIT_MS`, `MAX_KEY_PARTS` |
| Theme | `changeTheme`, `toggleTheme`, `isThemeMode`, `readDefaultThemeMode`, `readInitialThemeMode`, `applySavedThemeMode`, `THEME_MODES`, `applyThemePair`, `findThemePair`, `readThemePair`, `setCustomThemes`, `customThemesSignal`, `isThemeListReadySignal`, `loadConfigTheme`, `followConfigTheme`, `buildCustomThemeCss`, `isValidCustomTheme`, `toCustomThemeList`, `unwrapThemesModule`, `readLogoUrl`, `DAISYUI_THEME_PAIR` |
| Menu / navigation | `setMenu`, `setMenuLoading`, `clearMenu`, `setNavigation`, `setNavigationLoading`, `changeNavigationMode`, `setMenuVisible`, `toggleMenuVisible`, `toggleSidebar`, `closeSidebar`, `toggleSidebarCollapsed`, `closeAllMenus`, `filterVisibleNavigation`, `toNavigation`, `toNavItem`, `toNavItems`, `flattenRootMenus`, `sortActiveMenus`, `compareMenuPriority`, `isRootMenu`, `unwrapRootMenu`, `readMenuRows`, `readMenuPermissions`, `findNavTrail`, `isNavItemActive`, `isPathMatch` |
| Access | `canAccess`, `canAccessPath`, `findNavItemByPath`, `FULL_ACCESS` |
| Branch | `setBranch`, `setBranches`, `clearBranch`, `readBranchId`, `findBranch`, `pickBranch`, `toBranchOptions`, `handleBranchSelect`, `readBranchName`, `DEFAULT_BRANCH_LABEL` |
| Company | `setCompanyDetails`, `readCompanyDetails`, `readCompanyThemeName`, `DEFAULT_COMPANY_THEME`, `isCompanyPending`, `readAppNameLabel` |
| Layout choice / prefs | `changeLayoutChoice`, `applySavedLayoutChoice`, `toLayoutChoice`, `applySavedPreference`, `startPreferenceSync` |
| Backend loaders | `callApiSource`, `loadSessionData`, `clearSessionData`, `loadConfigLanguages`, `loadConfigCompany`, `isSignalSource` |
| Feedback | `ShowToast`, `removeToast`, `clearToasts`, `ShowProgress`, `openSettings`, `closeSettings`, `openMediaPreview`, `closeMediaPreview`, `scrollToTop` |
| Utils | `readErrorMessage`, `unwrapData`, `readResponseRows`, `toOptionTypes`, `readCountryOptions`, `readLanguageOptions`, `readTelCode`, `readTelCodeOptions`, `formatBytes`, `parseSizeToBytes`, `sumFileSizes`, `isFileTypeAllowed`, `normalizeFileTypes`, `readFileExtension`, `readFileIconName`, `readUploadFiles`, `resolveLucideIcon`, `isLucideIcon`, `toLucideName`, `FALLBACK_ICON`, `readSessionId`, `resetSessionId`, `setLeaveGuard`, `encryptPayload`, `decryptResponse`, `isEncryptedEnvelope`, `SharedRegExp`, `readDataValue`, `readRowKey`, `readSearchText`, `readOptionLabel`, `formatDateInputValue`, `buildMediaStyle`, `readInitials`, `goBackInHistory`, `handleDocumentEscape`, `reloadPage`, `joinClassNames` |

### Layout choice
`changeLayoutChoice("app" | "aside")` saves `LAYOUT_CHOICE` and switches every library copy on the page. In the
settings dialog a click on the layout that is already chosen does nothing (nothing is saved again), so an app that
keeps its own value under `LAYOUT_CHOICE` is not overwritten.

## Components

| Group | Exports |
| --- | --- |
| Form controls (react-hook-form) | `TypeInput`, `TypeTextArea`, `TypeSelect`, `TypeSwitch`, `TypeCheckbox`, `TypeDate`, `TypeTime`, `TypeOtp`, `TypeList`, `TypeLang`, `TypeSearch`, `TypeFilter`, `TypeUpload`, `TypeUploadBox` |
| Actions / overlays | `TypeButton`, `TypeDropdown`, `TypeModal`, `TypeDrawer`, `TypeConfirm`, `OtpModal`, `TypeTable`, `TypeDataView`, `TypeIcon`, `TypeImage`, `TypeVideo`, `MediaViewer` |
| App parts | `AppBrand`, `UserMenu`, `UserDetailsModal`, `LanguageSwitcher`, `ThemeSwitcher`, `BranchSwitcher`, `SettingsMenu`, `ToastContainer`, `TopProgress`, `ScrollToTop`, `PageLoader` |
| Pages / states | `PermissionDenied`, `PageNotFound`, `ComingSoon`, `EmptyState` |
| Page blocks | `HeadLayout`, `ArticleLayout`, `ContentLayout`, `GridLayout`, `FloatLayout` |
| Skeletons | `SkeletonPage`, `SkeletonShell`, `SkeletonArticle`, `SkeletonTable`, `SkeletonForm`, `SkeletonCards`, `SkeletonDashboard`, `SkeletonChat`, `SkeletonMenu`, `SkeletonFloat`, `SkeletonAuthForm` |
| `shared-lib-web/layout` | `AppLayout`, `AsideLayout`, `AuthLayout`, `Header` (`HeaderMenuPosition`), `Sidebar`, `SidebarNav`, `SidebarCollapseButton`, `MegaMenuBar`, `MegaMenuPanel`, `RailFlyout`, `RailTooltip`, `DRAWER_ID` |
| `shared-lib-web/markdown` | `TypeMdx` (editor), `TypeMdv` (viewer), `TypeLangMd` (editor per language) |

```tsx
<TypeInput control={control} name="email" label={t("user.email")} type="email" rules={rules.email} />
<TypeButton action="primary" label={t("save")} icon="Save" type="submit" />
<TypeIcon name="users" />
```


### Modal — `TypeModal`

```tsx
<TypeModal isOpen={isOpen} title={t("users.edit")} onClose={close} size="md" footer={saveButton}>...</TypeModal>
<TypeModal isOpen={isOpen} ariaLabel={t("users.details")} onClose={close} isCloseHidden>...own header...</TypeModal>
```

| Prop | Use |
| --- | --- |
| `title` | heading (already translated); also the dialog's accessible name |
| `ariaLabel` | accessible name when there is no `title` (an own header); default `title` |
| `size` | `"sm"`, `"md"` (default), `"lg"`, `"xl"`, `"2xl"`, `"4xl"`, `"full"` |
| `footer` | buttons at the bottom |
| `isCloseHidden` | hides the ✕; Escape and a backdrop click still close |

### Skeletons — `SkeletonShell`
`SkeletonShell` is the whole signed-in screen (sidebar with brand and menu rows, top bar, page). Use it as the start-up
fallback of a shell: `<SharedWebUiProvider loadingFallback={<SkeletonShell />}>`.

### Skeletons — `SkeletonAuthForm`
`SkeletonAuthForm` is a whole sign-in screen: the hero on the left (logo, title, chips) and the form card on the right
(`fields`, default 2: email + password, remember me, submit). Use it as the `Suspense` fallback of a login page or an
auth MFE that draws that screen. `AuthLayout`'s own fallback is the smaller `SkeletonForm` (2 fields and a submit).

```tsx
<Suspense fallback={<SkeletonAuthForm />}><LoginPage /></Suspense>
<SkeletonAuthForm fields={3} />   // for example sign up: name, email, password
```

### User details — `UserDetailsModal`

The signed-in user: avatar, name, email, a details card (name, mobile number, role chips, email), the language,
Light / Dark and sign out. Layout and navigation are off by default.

```tsx
<UserDetailsModal
  isOpen={isOpen}
  onClose={closeUserDetails}
  name="Admin User"
  email="super@admin.com"
  mobile="0000000000"
  roles={["Super Admin", "Admin"]}   // texts or translation keys
  onSignOut={signOut}
  showLayoutChoice                   // App / Aside layout, default false
  showNavigationMode                 // Sidebar / Mega menu, default false (only while App layout is chosen)
  showEmptyFields                    // every field, "---" for a missing one; default false (only filled fields)
/>
```

### OTP modal — `OtpModal`

1. Set the send / verify URLs in `config.ts`:

```ts
http: {
  baseUrl: API_BASE_URL,
  otp: {
    sendUrl: `${MS_URLS.sor}/otp-send`,     // POST { userid }          -> { data: { message, oid, uid } }
    verifyUrl: `${MS_URLS.sor}/otp-verify`, // POST { otp, oid, uid }   -> { data: { message, oid, uid } }
    resendSeconds: 180,                   // optional, default 180
    length: 6,                            // optional, default 6
  },
},
```

2. Render `<OtpModal />` once (page or layout) and open it. The code is sent on open:

```tsx
import { OtpModal, openOtpModal, type OtpVerifiedResult } from "shared-lib-web";

export function handleEmailVerified(result: OtpVerifiedResult): void {
  // result = { oid, uid, otp }
}

export function verifyEmail(): void {
  openOtpModal({
    userId: email,                        // sent as "userid" and shown in the dialog
    title: t("login.otpTitle"),           // optional, default t("ui.otpTitle")
    message: t("login.otpMessage"),       // optional, default t("ui.otpText")
    onVerified: handleEmailVerified,      // optional, called after a successful verify
    onCancel: handleOtpCancel,            // optional
  });
}

<OtpModal />
```

Every component exports its `*Props` type (`TypeInputProps`, `AppLayoutProps` …).

## Types

`UiConfig`, `HttpConfig`, `AppType` (`"spa" | "shell" | "mfe"`), `PageMode`, `LayoutConfig`, `NavItem`,
`NavigationMode`, `ScreenPermissions`, `ScreenAction`, `ApiSource`, `ValueSignal`, `Direction`, `LanguageOption`,
`LocaleLoader`, `LocaleCodeLoader`, `LocaleMessages`, `LocaleModule`, `LocaleBundle`, `LocaleFileLoader`,
`LocaleGroupFiles`, `Theme`, `ThemeMode`, `ThemePairNames`, `ThemePair`, `ThemesLoader`, `CustomTheme`, `CustomThemeEntry`, `CustomThemeMap`,
`CustomThemes`, `CustomThemesModule`, `CompanyDetails`, `CompanySource`, `ToastPosition`, `ToastItem`, `ToastType`,
`AuthUser`, `BranchOption`, `BranchRowType`, `BranchResponseType`, `BranchSource`, `LangResponseType`, `LangSource`,
`LanguageRowType`, `MenuAccessType`, `MenuOptions`, `MenuResponseType`, `MenuSource`, `ScreenAccessType`,
`TranslationType`, `TranslationRecord`, `TranslateFunction`, `TranslateParams`, `UiContextState`, `UiContextValue`,
`OpenPageOptions`, `QueryParamOptions`, `QueryParamValues`, `LayoutChoice`, `FileTypeRules`, `UploadValue`,
`UploadOptions`, `MediaPreview`, `MediaType`, `MediaFit`, `MediaSize`, `IconName`, `TableColumn`, `ModalSize`,
`DrawerSide`, `DrawerSize`, `ListSelectionMode`, `LangInputType`, `TimeGranularity`, `ButtonAction`, `ControlSize`,
`TypeFieldProps`, `EncryptedEnvelope`, `WritableLocaleBundleSignal`, `StoredValue`, `HttpParams`, `HttpHeaders`.


## Development

```bash
npm install
npm run verify      # typecheck + code style + tests + build
```

Code rules: [CODING_RULES.md](./CODING_RULES.md). Examples: `example-basic/`, `example/`, `example-mfe/`.

## License

[MIT](./LICENSE)
