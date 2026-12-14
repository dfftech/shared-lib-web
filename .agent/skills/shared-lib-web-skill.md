---
name: shared-lib-web
description: >
  How to build a React app on shared-lib-web: SharedWebUiProvider + config.ts + signals for backend data
  (company details, menu, branches, languages, theme JSON) + pages picked from ?page (NO router). Covers every
  export: layouts (AppLayout, AsideLayout, AuthLayout and parts), page blocks, Type* react-hook-form controls,
  markdown controls, overlays, OTP modal, TypeTable / TypeDataView, media, skeletons, toasts, session, permissions,
  branches, i18n with RTL, light/dark company themes, AppHttp and AppStorage. Use it for any change in an app that
  imports shared-lib-web; pair it with react-web-skill.md (module folders) and dff-code-style-skill.md (code style).
---

# shared-lib-web — agent guide

Use the library; do not rebuild what it already has. Full details and every prop: `README.md` of this repository.
Working references: `example-basic/` (one language), `example/` (everything), `example-mfe/` (shell + microfrontends).

## Imports

| From | Exports |
| --- | --- |
| `shared-lib-web` | provider, hooks, signals, services, Type* controls, components, page blocks, skeletons, AppHttp, AppStorage, types |
| `shared-lib-web/layout` | `AppLayout`, `AsideLayout`, `AuthLayout`, `Header`, `Sidebar`, `SidebarNav`, `SidebarCollapseButton`, `MegaMenuBar`, `MegaMenuPanel`, `RailFlyout`, `RailTooltip`, `DRAWER_ID`, `DEFAULT_HEADER_MENU_POSITION` |
| `shared-lib-web/markdown` | `TypeMdx`, `TypeMdv`, `TypeLangMd` (needs `@uiw/react-md-editor`) |
| `shared-lib-web/styles.css` | `@import` it in `index.css` after `tailwindcss` |

## Hard rules

1. **No router.** Pages come from `useCurrentPage()`; change them with `openPage()` / `PageLink`. Never add react-router-dom.
2. **Never re-implement** header, sidebar, mega menu, switchers, translation, RTL, query-param helpers, toasts,
   modal / drawer / confirm, skeletons, empty / 404 / permission pages, HTTP or storage helpers. Import them.
3. **HTTP only through `AppHttp`**, storage only through `AppStorage` + the key constants. No `fetch`, no own
   `app.http.ts` / `app.storage.ts`. Service URLs (`MS_URLS`) live in the app's `config.ts`.
4. **Backend data the shell shows are signals in the config** (`companyDetails`, `supportLanguages`, `branches`,
   `menuNavigation`, optionally `locale`, `theme`). The app fills them; `null` = not here yet; set `[]` / `{}` on errors.
5. **Icons only through `TypeIcon`** or icon-name strings (`icon="Save"`, `NavItem.icon`). No direct lucide imports, no react-icons.
6. **DaisyUI semantic colours only** (`bg-base-100`, `text-base-content`, `btn-primary`, `text-error`). Never `bg-white`,
   `text-gray-*`, `dark:`. Full class names only (no `"btn-" + x`).
7. **Data tables:** `TypeDataView` (TanStack) or `TypeTable`. Never AG Grid.
8. **Texts:** every visible text through `t()` / `translate()`; keys are `"key"` or `"group.key"` (one level only).
9. **Code style** (`npm run check:style`): top-level functions only, no call inside a call, no chained calls, named
   exports, `.ts` logic + `.tsx` markup with the same base name, imports with extensions. Pass values to handlers with
   `data-value` (`TypeButton dataValue` → `readDataValue(event)`), never inline arrows. Build control props with
   top-level builder functions, not `useMemo`.
10. `useUi()`, `useCurrentPage()`, `useQueryParam()` already subscribe to signals: do not add `useSignals()` in the
    same component. A component that reads `someSignal.value` without them calls `useSignals()`.
11. Vite: `define: { global: "globalThis" }`. Same `appNameKey` in a shell and all its MFEs.

## Files an app has

```
src/
├── main.tsx                       createRoot(...).render(<Root />)
├── root.tsx                       useEffect(startAppInit, RUN_ONCE) + <SharedWebUiProvider type config loadingFallback><App /></SharedWebUiProvider>
├── config.ts                      UiConfig + MS_URLS (readEnvData / toAbsoluteUrl)
├── app-init/app-init-signals.ts   signal<CompanySource|null>, signal<MenuSource|null>, signal<CustomThemesModule|null> ... (null)
├── app-init/app-init.service.ts   loads company details -> theme JSON at start; menu (and branches) after sign in
├── app.tsx                        signed out: <AuthLayout><LoginPage/></AuthLayout>; signed in: layout + PAGES[page]
├── index.css                      @import "tailwindcss"; @import "shared-lib-web/styles.css"; @plugin "daisyui" {...}
├── locales/{code}.json            (or locales/{code}/{group}.json with loadLocaleGroups, or texts from an API)
└── modules/...                    see react-web-skill.md
public/env.js                      window.env = { REACT_APP_<KEY>_API_BASE_URL: "..." }
```

`app.tsx` pattern:

```tsx
/** Skeleton while the menu loads (no menu = every page allowed), PermissionDenied without read, else the page. */
function readAllowedPage(pageElement: ReactElement): ReactElement {
  if (navigationLoadingSignal.value) {
    return pageLoading;                        // const pageLoading = <SkeletonPage />;
  }
  return screenAccessSignal.value.read ? pageElement : denied;   // const denied = <PermissionDenied />;
}

const pageElement = PAGES[page] ?? notFound;   // PAGES keys = backend menu hrefs
const allowedPage = readAllowedPage(pageElement);
<AppLayout headerEnd={userMenu} sidebarUser={sidebarUserMenu}>
  <Fragment key={page}>{allowedPage}</Fragment>
</AppLayout>
```

## Recipes

| Task | Do this |
| --- | --- |
| Add a page | Menu entry in the backend (`href`, `icon`, permissions) + one `PAGES` entry in `app.tsx` (key = href). |
| Go to a page | `openPage("/profiles")`, `openPage("/profiles", { userId })`, `<PageLink page="/profiles">`. |
| Keep popup / drawer state | `setQueryParam("userId", id)`, `removeQueryParam("userId")`; read with `useQueryParam("userId")` (component) or `readQueryParam` (handler). |
| Call the API | `await AppHttp.Get<Reply>(\`${MS_URLS.main}/x\`, params)`, `Post(url, body)`, `Put(url, id, body)`, `Patch(url, body)`, `Delete(url, id)`, `Load("COUNTRY")`, `GetShared(url)` (same data for everyone). Errors: `readErrorMessage(error)`. |
| Show a message | `ShowToast(text, "success" \| "error" \| "warning" \| "info")`. |
| Sign in / out | After the login API: `startSession(user, isRemembered)`. Log out: `endSession()`. State: `isAuthenticatedSignal`, `authUserSignal`. |
| Sign in from `window.env` | Set `REACT_APP_<KEY>_AUTH_JWT_TOKEN` (and `http.regenerateUrl`). The provider decodes it at once: `authUserSignal` = its user, saved as `AUTH_USER` (user) + `SESSION_INFO` (all claims) in sessionStorage; then exchanges it at `regenerateUrl` (sign out on failure). Write no code for it; load the menu from `authUserSignal` (`persona`, `roles`). |
| Check permissions | Page (in `app.tsx`): `<SkeletonPage />` while `navigationLoadingSignal.value`, then `screenAccessSignal.value.read ? page : <PermissionDenied />`. Button: `canAccess("update")`. Handler: `if (isAccessDenied("delete")) return;`. Permissions come only from the `config.menuNavigation` signal (e.g. `navSignal`) and the current page, never from storage; all allowed until the menu is loaded. |
| Menu | `menuSignal.value = reply` after sign in (`null` first = skeleton, `[]` on error). Hide it: `setMenuVisible(false)`. |
| Branches | `branchSignal.value = reply` after sign in, before the menu. Selected: `branchIdSignal`; requests send `x-branch-id`. |
| Brand | `companySignal.value = reply` (`appName`, logos, `faviconUrl`, `theme`, `locales`). `isAppNameHidden: true` = logo only. |
| Languages | From company `locales` or `supportLanguages`. Switch: `changeLanguage(code)`. Backend multi-language text: `trans(row.nameLang, row.name)`. |
| Theme | `config.theme` = signal with the company theme JSON (`[{ name: "org-light", isDark: false, variables }, { name: "org-dark", isDark: true, ... }]`). User switch: `changeTheme("dark")` / `toggleTheme()`. |
| Form | `useForm` in `{module}.form.ts`; `TypeInput` / `TypeSelect` / ... with `{ control, name, label, rules }`; submit with `form.handleSubmit(topLevelHandler)`. |
| Sticky page header | `<HeadLayout title actions={<TypeButton type="submit" form="x-form" .../>} />` + `<form id="x-form">`. |
| List page | `HeadLayout` (title, `TypeSearch`, `TypeFilter`) + `TypeDataView` + `FloatLayout` with an add `TypeButton isIconOnly`. |
| Edit / view panel | `TypeDrawer`; dialog: `TypeModal`; delete: `TypeConfirm tone="error"`. |
| Verify email / phone | `http.otp` in config, render `<OtpModal />` once, `openOtpModal({ userId, onVerified })`. |
| Upload | `TypeUpload` (form) / `TypeUploadBox` (controlled) with `fileType`, `maxSize`; then `uploadToSignedUrl(file, uploadUrl, downloadUrl)`. |
| Loading | `Suspense` fallback or `isLoading ? <SkeletonForm /> : ...` (see skeleton list). |
| Empty / errors | `EmptyState`, `PermissionDenied`, `PageNotFound`, `ComingSoon` (picture). |
| Microfrontend | `<SharedWebUiProvider type="mfe">`, no `AppLayout`, `layout.pageMode: "path"`, reuse `readSavedCompanyDetails()` and `readThemePair()` before calling the API (the saved theme pair only when its entry names are `"<theme>"` / `"<theme>-…"` for `readCompanyThemeName(details)`, else GET the theme again). No permission check inside an MFE (it has no menu, so `screenAccessSignal` / `canAccess` always allow): the shell mounts it only when `canAccessPath("read", path)` and the menu is loaded, else shows `<PermissionDenied />`. |

## Config (`UiConfig`) keys

`appNameKey` (required; storage prefix + `window.env` prefix) · `companyDetails` (required signal) · `isAppNameHidden` ·
`supportLanguages` · `branches` · `menuNavigation` · `locale` (function `(code) => import(...)` /
`loadLocaleGroups.bind(null, import.meta.glob(...))` / signal + `fillLocaleBundle`) · `defaultLanguage` · `theme`
(function or signal) · `homePath` · `branchLabel` ·
`layout { defaultLayout, menuMode, showMenu, isSidebarCollapsible, headerSettings, showLayoutChoice, toastPosition, showScrollToTop, pageParam, pageMode }` ·
`http { baseUrl, logoutUrl, signoutUrl, regenerateUrl, tokenKey, tokenCookie, credentials, headers, loadUrl, showProgress, otp { sendUrl, verifyUrl, resendSeconds, length } }`.

There are NO config keys `languages`, `navigation`, `appName`, `logoUrl`, `themes`, `darkThemes`, `loadThemes`,
`customThemes`, and NO provider props `nav`, `lang`, `branch`.

## Export index

Every public export, by area. Exact props and signatures: `README.md`.

**Provider and hooks** — `SharedWebUiProvider` (`config`, `type`, `loadingFallback`; mounts toasts, progress bar, media
popup, settings dialog), `useUi` (`t`, `locale`, `direction`, `theme`, `themeMode`, `isDarkTheme`, `isReady`,
`languages`, `config`, `changeLanguage`, `changeTheme`, `toggleTheme`), `useCurrentPage`, `useQueryParam`,
`ThemeProvider`, `TranslationProvider`, `UiContext`, `setAppConfig`, `readAppConfig`.

**Pages** — `openPage`, `navigate`, `route`, `PageLink`, `isPageActive`, `readCurrentPage`, `readPageParam`,
`readQueryParam`, `readQueryParams`, `setQueryParam`, `setQueryParams`, `removeQueryParam`, `buildPageHref`,
`buildPagePath`, `buildQueryHref`, `buildQueryString`, `isPathPageMode`, `readPageFromLocation`, `toPagePath`,
`toPageParamValue`.

**Session** — `startSession`, `endSession`, `restoreSession`, `isAuthenticatedSignal`, `authUserSignal`,
`readAccessToken`, `readTokenKey`, `AUTH_USER_KEY`, `redirectToLogoutUrl`, `startSessionSync`, `handleSessionEvent`,
`readCookie`, `readJwtToken`, `exchangeEnvToken`, `resetEnvTokenExchange`, `buildUserFromPayload`, `AUTH_JWT_TOKEN_ENV`.

**Permissions** — `screenAccessSignal`, `canAccess`, `isAccessDenied`, `canAccessPath`, `findNavItemByPath`, `FULL_ACCESS`.

**Menu / navigation** — `setMenu`, `setMenuLoading`, `clearMenu`, `setNavigation`, `setNavigationLoading`,
`filterVisibleNavigation`, `changeNavigationMode`, `setMenuVisible`, `toggleMenuVisible`, `toggleSidebar`,
`closeSidebar`, `toggleSidebarCollapsed`, `closeAllMenus`, `findNavTrail`, `isNavItemActive`, `isPathMatch`,
`readNavLabel`, `toNavigation`, `toNavItems`, `toNavItem`, `readMenuRows`, `readMenuPermissions`, `flattenRootMenus`,
`isRootMenu`, `unwrapRootMenu`, `sortActiveMenus`, `compareMenuPriority`.

**Branches** — `setBranches`, `setBranch`, `clearBranch`, `readBranchId`, `branchIdSignal`, `branchNameSignal`,
`branchesSignal`, `BranchSwitcher`, `readBranchName`, `DEFAULT_BRANCH_LABEL`, `toBranchOptions`, `findBranch`,
`pickBranch`, `handleBranchSelect`.

**Company / brand** — `companyDetailsSignal`, `setCompanyDetails`, `readCompanyDetails`, `readSavedCompanyDetails`,
`readCompanyThemeName`, `DEFAULT_COMPANY_THEME`, `isCompanyPending`, `readAppNameLabel`, `readLogoUrl`, `AppBrand`.

**Languages** — `changeLanguage`, `translate`, `trans`, `interpolate`, `lookupMessage`, `LanguageSwitcher`,
`setLanguages`, `toLanguageOptions`, `toLanguageOption`, `readLanguageRows`, `readDefaultLanguageCode`,
`resolveDirection`, `findLanguageOption`, `RTL_LANGUAGE_CODES`, `readBrowserLanguageCodes`, `matchLanguageCode`,
`readBrowserLanguage`, `readDefaultLanguage`, `readFallbackLanguage`, `readStartLanguageCandidates`, `DEFAULT_LANGUAGE`,
`loadLocaleMessages`, `unwrapLocaleModule`, `loadLocaleGroups`, `readLocaleFilePath`, `ROOT_LOCALE_GROUP`,
`fillLocaleBundle`, `requestedLocalesSignal`, `LOCALE_WAIT_MS`, `findDeepLocaleKeys`, `MAX_KEY_PARTS`,
`DEFAULT_UI_MESSAGES` (the `ui.*` keys to translate).

**Themes** — `changeTheme`, `toggleTheme`, `ThemeSwitcher`, `themeModeSignal`, `themeSignal`, `themePairSignal`,
`isDarkThemeSignal`, `DAISYUI_THEME_PAIR`, `THEME_MODES`, `isThemeMode`, `readDefaultThemeMode`, `readInitialThemeMode`,
`applySavedThemeMode`, `setCustomThemes`, `customThemesSignal`, `isThemeListReadySignal`, `readThemePair`,
`findThemePair`, `applyThemePair`, `loadConfigTheme`, `followConfigTheme`, `buildCustomThemeCss`, `isValidCustomTheme`,
`toCustomThemeList`, `unwrapThemesModule`.

**Layouts** (`shared-lib-web/layout`) — `AppLayout` (`headerEnd`, `headerMenu`, `headerMenuPosition`, `sidebarUser`,
`sidebarFooter`, `showHeader`, `showSidebar`, `header`, `sidebar`, `footer`), `AsideLayout` (`sidebarUser`,
`sidebarFooter`, `showSettings`, `showSidebar`, `sidebar`, `footer`), `AuthLayout`, `Header`, `Sidebar`, `SidebarNav`,
`SidebarCollapseButton`, `MegaMenuBar`, `MegaMenuPanel`, `RailFlyout`, `RailTooltip`, `DRAWER_ID`,
`DEFAULT_HEADER_MENU_POSITION`. Layout choice (main entry): `layoutChoiceSignal`, `changeLayoutChoice`,
`applySavedLayoutChoice`, `toLayoutChoice`. Layout signals: `isDesktopSidebarSignal`, `isMenuVisibleSignal`,
`isSidebarOpenSignal`, `isSidebarCollapsedSignal`, `isRailEverywhereSignal`, `isAsideLayoutSignal`,
`isSmallScreenSignal`, `navigationModeSignal`, `isSettingsOpenSignal`.

**Page blocks** — `HeadLayout` (`title`, `actions`, `children`, `isBelowHeader`, `isFullWidth`), `ArticleLayout`
(section: title / filters), `ContentLayout` (form or details card), `GridLayout` (table), `FloatLayout` (floating add button).

**Form controls** (react-hook-form; common props `control`, `name`, `label`, `rules`, `error`, `hint`, `disabled`,
`className`) — `TypeInput` (`type`, `placeholder`, `autoComplete`, `size`), `TypeTextArea` (`rows`), `TypeSelect`
(`options`, `placeholder`), `TypeSwitch` (`isCheckbox`), `TypeCheckbox`, `TypeDate` (`isDateTime`, `min`, `max`),
`TypeTime` (`granularity`), `TypeOtp` (`length`, `isLabelHidden`), `TypeList` (`options`, `selectionMode`),
`TypeLang` (`type`, `isTranslatable`; value `{ "en-US": "..." }`), `TypeUpload` / `TypeUploadBox` (`fileType`,
`maxSize`, `isMultiple`, `totalSize`, `onError` ...), `readUploadFiles`, `readOptionLabel`, `formatDateInputValue`.
Markdown: `TypeMdx` (`height`, `preview`), `TypeLangMd` (`height`, `isTranslatable`), `TypeMdv` (`text`, `textByLanguage`).

**Buttons / icons / menus / filters** — `TypeButton` (`label`, `action`, `icon`, `onPress`, `type`, `form`,
`dataValue`, `isLoading`, `isOutline`, `isIconOnly`, `isBlock`, `size`), `TypeIcon` (`name`, `size`, `title`,
`onPress`), `TypeDropdown` (`label`, `items`, `onSelect`, `icon`, `isIconOnly`, `align`, `isTop`), `TypeSearch`
(`name`, `label`, `value`, `onChange`, `onSearch`) + `readSearchText`, `TypeFilter` (`label`, `options`, `value`,
`onChange`, `allLabel`), `readDataValue`, `joinClassNames`.

**Overlays** — `TypeModal` (`isOpen`, `onClose`, `title`, `footer`, `size`, `isCloseHidden`), `TypeDrawer`
(`isOpen`, `onClose`, `title`, `subTitle`, `actions`, `side`, `size`), `TypeConfirm` (`isOpen`, `title`, `message`,
`tone`, `isLoading`, `onConfirm`, `onCancel`), `OtpModal`, `openOtpModal`, `closeOtpModal`, `cancelOtpModal`,
`otpSendCall`, `handleOtpResend`, `handleOtpVerify`, `stopOtpResendCountdown`, `formatOtpCountdown`, `readOtpConfig`,
`readOtpLength`, `OTP_FORM_ID`, `DEFAULT_OTP_LENGTH`, `DEFAULT_OTP_RESEND_SECONDS`, `otpModalSignal`,
`otpSessionSignal`, `otpIsSendingSignal`, `otpIsVerifyingSignal`, `otpResendSecondsSignal`.

**Tables** — `TypeTable` (`rows`, `columns: TableColumn[]`, `rowKey`, `isLoading`, `emptyKey`, `onRowClick`) +
`readRowKey`; `TypeDataView` (TanStack `ColumnDef` columns; `rendering` `"server"`/`"client"`; `layout` `rows` / `list`
/ `grid-column` / `grid-row` / `masonry-row` / `masonry-column`; paging, sorting, filters, column menu, pinning,
resizing, selection, `onEndReached`, `loading`, `labels`) + `TYPE_DATA_VIEW_LABELS`.

**Media** — `TypeImage` (`src`, `alt`, `previewSrc`, `fit`, `width`, `height`), `TypeVideo` (`src`, `title`, `poster`,
`isPreviewable`), `MediaViewer`, `openMediaPreview`, `closeMediaPreview`, `mediaPreviewSignal`, `buildMediaStyle`.

**App parts / feedback** — `UserMenu` (`name`, `email`, `avatarUrl`, `items`, `onLogout`, `isInSidebar`,
`showSettings`; in the sidebar its second line is the selected branch when there are branches, else the email) +
`readInitials`, `SettingsMenu` + `openSettings` / `closeSettings`, `ShowToast`, `removeToast`,
`clearToasts`, `toastsSignal`, `ToastContainer`, `ShowProgress`, `TopProgress`, `progressSignal`, `ScrollToTop`,
`scrollToTop`, `PageLoader`, `EmptyState` (`icon`, `titleKey`, `descriptionKey`, `action`), `PermissionDenied`,
`PageNotFound`, `ComingSoon` (`imageUrl` = own picture, else the built-in one; `titleKey` = alt text, `imageClassName`; base64 transparent PNG `COMING_SOON_IMAGE`, light + dark theme).

**Skeletons** — `SkeletonShell`, `SkeletonAuthForm` (`fields`), `SkeletonPage` (a `SkeletonHead` bar + a table),
`SkeletonHead` (`isFullWidth`; same box as `HeadLayout`), `SkeletonForm` (`fields`,
`showTextArea`, `showSubmit`), `SkeletonTable`, `SkeletonCards` (`count`), `SkeletonDashboard`, `SkeletonArticle`,
`SkeletonChat`, `SkeletonMenu`, `SkeletonFloat`.

**HTTP** — `AppHttp` (`Get`, `GetShared`, `Post`, `Put`, `Patch`, `Delete`, `Load`, `Media`, `DownloadFile`,
`CloudUpload`, `uploadFile`, `withProgress`, `BaseUrl`, `FullUrl`, `setHeader`, `Headers`, `RawHeaders`),
`uploadToSignedUrl`, `clearSharedGetCache`, `ensureFreshToken`, `jwtRegenerateCall`, `requestRegeneratedToken`,
`readRegenerateUrl`, `sendSignoutRequest`, `readSignoutUrl`, `readHttpCredentials`, `API_BASE_URL_ENV`,
`toAbsoluteUrl`, `isHttpUrl`, `joinUrl`, `readErrorMessage`, `unwrapData`, `encryptPayload`, `decryptResponse`,
`isEncryptedEnvelope`.

**Storage** — `AppStorage` (`getData`, `getText`, `setData`, `removeData`, `clearData`, `cleanLocalStorage`,
`envData`), `readEnvData`, `readEnvPrefix`, `buildEnvPrefix`, `readAppStoragePrefix`, `readPrefixedKey`,
`isLocalStorageKey`, `readLocalStorageKeys`. Keys used by the library: `AUTH_USER`, `SESSION_INFO`, `LANG`, `THEME`,
`THEME_DATA`, `COMPANY_DETAILS`, `LAYOUT_CHOICE`, `MENU_MODE`, `SIDEBAR_COLLAPSED`, `REMEMBER_ME`, `BRANCH_ID`,
`BRANCH_NAME`, `ACTIVE_SESSION_ID`; `TOKEN` only names the token cookie (the token is never in storage). Exported but
**never read or written by the library** — do not use them for permissions, menu or screen actions: `SCREEN_ACCESS`,
`SCREEN_ACTION`, `NAV`, `TRANS`, `DIR`, `OTP_ID`, `REGEN_EXPIRES_AT` (screen access = `screenAccessSignal` from the menu
signal; screen action = query params). Also: `StorageKeys`, `LOCAL_STORAGE_KEYS`, `DEFAULT_APP_STORAGE_PREFIX`,
`ENV_NAME_START`, `PREFERENCE_EVENT`, `SESSION_EVENT`.

**Utilities** — `toOptionTypes`, `readResponseRows`, `readCountryOptions`, `readTelCodeOptions`, `readTelCode`,
`readLanguageOptions`, `parseSizeToBytes`, `formatBytes`, `sumFileSizes`, `normalizeFileTypes`, `isFileTypeAllowed`,
`readFileExtension`, `readFileIconName`, `resolveLucideIcon`, `isLucideIcon`, `toLucideName`, `FALLBACK_ICON`,
`readSessionId`, `resetSessionId`, `setLeaveGuard`, `SharedRegExp`, `goBackInHistory`, `reloadPage`,
`handleDocumentEscape`, `isSignalSource`, `startPreferenceSync`, `applySavedPreference`.

**Other signals** — `uiConfigSignal`, `appTypeSignal`, `currentPageSignal`, `queryParamsSignal`, `pathnameSignal`,
`localeSignal`, `directionSignal`, `languagesSignal`, `translationSignal`, `fallbackTranslationSignal`,
`isTranslationReadySignal`, `navigationSignal`, `navigationLoadingSignal`.

**Types** — config: `UiConfig`, `LayoutConfig`, `HttpConfig`, `OtpConfig`, `AppType`, `PageMode`, `NavigationMode`,
`ToastPosition`, `ConfigSignal`, `ValueSignal`; replies: `CompanyDetails`, `CompanySource`, `MenuAccessType`,
`MenuResponseType`, `MenuSource`, `MenuOptions`, `LanguageRowType`, `LangResponseType`, `LangSource`, `BranchRowType`,
`BranchResponseType`, `BranchSource`, `BranchOption`; session: `AuthUser`, `ScreenPermissions`, `ScreenAccessType`,
`ScreenAction`; navigation: `NavItem`, `OpenPageOptions`, `QueryParamOptions`, `QueryParamValues`, `LayoutChoice`,
`HeaderMenuPosition`; languages: `Direction`, `LanguageOption`, `LocaleMessages`, `LocaleModule`, `LocaleLoader`,
`LocaleCodeLoader`, `LocaleBundle`, `LocaleFileLoader`, `LocaleGroupFiles`, `WritableLocaleBundleSignal`,
`TranslationType`, `TranslationRecord`, `TranslateFunction`, `TranslateParams`; themes: `Theme`, `ThemeMode`,
`ThemePairNames`, `ThemePair`, `ThemesLoader`, `CustomTheme`, `CustomThemeEntry`, `CustomThemeMap`, `CustomThemes`,
`CustomThemesModule`; context: `UiContextValue`, `UiContextState`; feedback: `ToastItem`, `ToastType`; controls:
`TypeFieldProps`, `ButtonAction`, `ControlSize`, `IconName`, `ModalSize`, `DrawerSide`, `DrawerSize`,
`ListSelectionMode`, `LangInputType`, `TimeGranularity`, `TableColumn`, `TypeDataViewLayout`, `TypeDataViewLabels`;
files / media: `UploadOptions`, `UploadValue`, `FileTypeRules`, `MediaPreview`, `MediaType`, `MediaFit`, `MediaSize`;
OTP: `OtpOpenOptions`, `OtpVerifiedResult`, `OtpSession`, `OtpFormType`, `OtpModalState`; HTTP / storage:
`HttpParams`, `HttpHeaders`, `StoredValue`, `EncryptedEnvelope`, and from dff-util `ResponseType`, `SearchType`,
`OptionType`, `FileType`, `JsonValueType`, `KeyValueType`, `OrderType`, `PersonaType`, `PubSubEventType`,
`RequestBodyType`, `RequestByCodeType`, `RequestByIdType`, `RequestByKeyType`, `RequestByNameType`,
`RequestByTypeType`, `RequestParamType`, `RequestQueryType`, `SessionInfo`, `SessionUser`.

**Component props types** — `SharedWebUiProviderProps`, `ThemeProviderProps`, `TranslationProviderProps`,
`PageLinkProps`, `AppLayoutProps`, `AsideLayoutProps`, `AuthLayoutProps`, `HeaderProps`, `SidebarProps`,
`SidebarNavProps`, `SidebarCollapseButtonProps`, `HeadLayoutProps`, `SectionLayoutProps`, `AppBrandProps`,
`LanguageSwitcherProps`, `UserMenuProps`, `UserMenuItem`, `SettingsMenuProps`, `ScrollToTopProps`, `EmptyStateProps`,
`ComingSoonProps`, `SkeletonHeadProps`, `SkeletonFormProps`, `SkeletonCardsProps`, `SkeletonAuthFormProps`, `TypeIconProps`,
`TypeInputProps`, `TypeTextAreaProps`, `TypeSelectProps`, `TypeSwitchProps`, `TypeCheckboxProps`, `TypeDateProps`,
`TypeTimeProps`, `TypeOtpProps`, `TypeListProps`, `TypeLangProps`, `TypeSearchProps`, `TypeFilterProps`,
`TypeUploadProps`, `TypeUploadBoxProps`, `TypeImageProps`, `TypeVideoProps`, `TypeButtonProps`, `TypeDropdownProps`,
`TypeModalProps`, `TypeDrawerProps`, `TypeConfirmProps`, `TypeTableProps`, `TypeDataViewProps`, `TypeMdxProps`,
`TypeMdvProps`, `TypeLangMdProps`. Type a builder's return with them: `function buildEmailProps(...): TypeInputProps<UserType>`.
