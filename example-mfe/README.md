# shared-lib-web – microfrontend example (single-spa + Vite + Tailwind)

Four separate Vite projects, each with its own `package.json`:

| Folder | Port | What |
| --- | --- | --- |
| `shell/` | 9000 | **The only app layout**: `AppLayout` or `AsideLayout` (from `ORG-LAYOUT_CHOICE`) (header with the settings dialog, side menu, user), single-spa, **no login of its own**, and its own pages: Home and **Settings** (layout app / aside, menu navigation sidebar / mega menu, language and theme — saved as `ORG-LAYOUT_CHOICE`, `ORG-MENU_MODE`, `ORG-LANG`, `ORG-THEME`) |
| `auth/` | 5186 (dev) / 5176 (built) | MFE: the login page (`AuthLayout` + form). The shell shows it while nobody is signed in, whatever the address |
| `forms/` | 5187 (dev) / 5177 (built) | MFE: form with a sticky `HeadLayout` (Cancel / Submit), validation, toast |
| `profile/` | 5188 (dev) / 5178 (built) | MFE: profile with a `TypeImage` avatar and an edit `TypeDrawer` |

### DataView examples

The profile MFE includes a `TypeDataView` backed by TanStack Table as an integration example. The full example app
contains runnable examples for `rows`, `list`, `grid-column`, `grid-row`, `masonry-row` and
`masonry-column`, plus paging, server sorting/filtering, selection and custom cards/list items.

```bash
node run-all.mjs install   # npm install in every folder   (or: npm run example-mfe:install from the repo root)
node run-all.mjs start     # npm run dev everywhere: shell 9000, MFEs 5187-5188 -> open http://localhost:9000
node run-all.mjs serve     # MFEs built + served on 5177-5178 (switch the urls in env.mfe.js), shell 9000
node run-all.mjs build     # production builds
```

Each folder also runs on its own:

| Folder | `npm run dev` | `npm run serve` (built) |
| --- | --- | --- |
| `shell/` | 9000 | – |
| `auth/` | 5186 – alone at `/`, or loaded by the shell from `/src/main.tsx` | 5176 `auth.js` |
| `forms/` | 5187 | 5177 `forms.js` |
| `profile/` | 5188 | 5178 `profile.js` |

`env.mfe.js` points at the dev servers (`http://localhost:5187/src/main.tsx` …). For the built files use the
`.js` urls (listed at the bottom of `env.mfe.js`); in production, the URLs of the deployed `dist/` files.

## Project layout (`.agent/skills/react-web-skill.md`)

Every project follows the react-web skill: startup files at the top of `src/`, one folder per module, logic (`.ts`) and
markup (`.tsx`) in files with the same name, props for the `Type*` controls built in the `.ts` file and spread in the
`.tsx` (`<TypeInput {...model.emailProps} />`), named exports only.

```
src/
├── main.tsx · dev.tsx · config.ts · mfe-page.tsx · mfe-lifecycles.ts   start-up (MFEs) / shell.tsx · mfe.ts · session.ts (shell)
├── app-{module}.tsx                MFE root: MfePage + Suspense + screenAccessSignal check (auth: no access check)
└── modules/{module}/
    ├── {module}.page.tsx           the page (loads the option lists)
    ├── components/
    │   ├── {module}.form.ts/.tsx   form: useForm + build...Props() / view only
    │   └── {module}.view.ts/.tsx   read-only view
    └── hooks/
        ├── types.ts                types only
        ├── data.ts                 default values (…InitValues, getDefault…())
        ├── validation.ts           rules: dff-util ConstKeys messages, RegExp patterns
        ├── service.ts              state (signals, drawer open, session) — no HTTP
        ├── service-http.ts         every HTTP call + its loading signal (auth: POST sor/auth-signin)
        └── service-load.ts         option lists + their loading signals (roles)
```

| Project | Modules |
| --- | --- |
| `auth/` | `modules/auth/login` (login form, signed-in view when alone) — `app-auth.tsx` |
| `forms/` | `modules/forms` (contact form) — `app-forms.tsx` |
| `profile/` | `modules/profile` (profile view + edit form in a drawer) — `app-profile.tsx` |
| `shell/` | `modules/dashboard` (Home, `/dashboard` fallback), `modules/settings` (Settings) — `shell.tsx` |

## The shell (`shell/src/`)

| File | What |
| --- | --- |
| `config.ts` | App key, languages, themes, texts + the shell parts (company details = app name / logos / favicon, header settings, API URL, menu) |
| `session.ts` | Start-up loading, the menu (`navSignal`, after sign in), sign out, and the address following the session — signing in is the auth MFE's job |
| `mfe.ts` | Everything single-spa: reads `env.mfe.js`, registers the MFEs, `syncMfes()` |
| `shell.tsx` | The UI: provider, `AppLayout` / `AsideLayout` with a plain `<div id="mfe-body" />`, `SHELL_PAGES`; signed out = only `#mfe-body` with the auth MFE |
| `top-menu.ts/.tsx` | The own header menu (`AppLayout headerMenu`, quick links): `TOP_MENU_POSITION` = `"left"`, `"center"` (default) or `"right"`; not passed in mega menu mode |
| `modules/settings/settings.page.ts/.tsx` | The Settings page (a shell page, not an MFE): layout, menu navigation, language, theme |
| `modules/dashboard/dashboard.page.ts/.tsx` | The shell's Home page (fallback for `/dashboard`): a card per page MFE |
| `main.tsx` | Start: render |

## Addresses

The shell uses `layout.pageMode: "path"`, so every page is a real address:

| Page | Address |
| --- | --- |
| Home (a shell page) | `http://localhost:9000/` |
| Settings (a shell page) | `http://localhost:9000/settings` |
| Forms | `http://localhost:9000/forms` |
| Profile | `http://localhost:9000/profile` |

## Shell pages vs MFEs

`/settings` (Settings) and `/dashboard` (the shell's Home page) are pages of the shell itself — clicking Settings in
the menu stays in the shell and shows `modules/settings/settings.page.tsx`. They are registered in `SHELL_PAGES` (`shell.tsx`).
An MFE of `env.mfe.js` with the same path **wins** (single-spa mounts it anyway), so the shell's `/dashboard` page is
only a fallback until a dashboard MFE is configured. Every other path is an MFE of `env.mfe.js` (or ComingSoon):

```tsx
const SHELL_PAGES: Record<string, ComponentType> = {
  "/dashboard": DashboardPage,   // fallback: a "/dashboard" MFE in env.mfe.js wins
  "/settings": SettingsPage,
};
```

**Home:** without a token home is `/auth?page=login` (the auth MFE); with a token home is `/dashboard`
(`SIGNED_IN_HOME` in `session.ts`, `homePath` in `config.ts`). A bare `/` while signed in goes to `/dashboard`.

## Redirecting from code

Use the library — in the shell and in every MFE (each MFE config sets `layout.pageMode: "path"`, like the shell):

```ts
import { openPage, navigate, route, PageLink, readQueryParam, setQueryParam } from "shared-lib-web";

openPage("/profiles");                                   // push: /profiles (single-spa mounts the profile MFE)
openPage("/auth", { page: "login" }, { isReplace: true }); // replace (Back skips it): /auth?page=login
openPage("/app-settings", { tab: "notes" });             // with query values: /app-settings?tab=notes
navigate("/profiles");  route("/profiles");              // aliases of openPage (same arguments)
setQueryParam("tab", "notes");                           // only a query value on the current page
const tab = readQueryParam("tab");                       // read it (undefined when missing)

<PageLink page="/profiles">Profile</PageLink>            // a link (Ctrl+click opens a new tab)
```

Use the paths of `env.mfe.js` (or a shell page). Never `window.location.href = ...` — that reloads the whole shell.

## Signed out: the auth MFE

The shell has no login page. The `env.mfe.js` entry with `isAuth: true` is active while nobody is signed in (its `path`,
for example `/auth`, is the address shown then: `/auth?page=login`),
so `http://localhost:9000/forms` signed out shows the login, and after sign in the same address shows the forms MFE.

1. The auth MFE (`modules/auth/login`) posts `sor/auth-signin` (`hooks/service-http.ts`) and signs in with the library: `startSession(user)` (`hooks/service.ts`).
2. The library fires `SESSION_EVENT`; the shell's own library copy reads the token and user from sessionStorage
   (same page, same `ORG-` keys) — `isAuthenticatedSignal` turns true in the shell.
3. The shell renders its layout, loads the menu, and single-spa unmounts the auth MFE and mounts the page MFE.
4. Sign out in the shell's user menu → `SESSION_EVENT` again → the auth MFE comes back.

The address follows the session (`followSignInAddress` in `shell/src/session.ts`):

| When | Address |
| --- | --- |
| Signed out (log out, or opening the app without a session) | `/auth?page=login` (replaced, so Back does not return to it) |
| Opened `/profile` without a session, then signed in | `/profile` (the page asked for is remembered) |
| Signed in after a log out (or nothing was asked for) | `/dashboard` |
| Opened `/auth` or `/` while already signed in | `/dashboard` |

The auth MFE also sets `companyDetails`, so its login page shows the brand (logo, app name, favicon).

## Runtime settings: `public/env.js`

Like the other examples, every project has `public/env.js` (loaded first by its `index.html`) with `window.env`.
Set `REACT_APP_ORG_API_BASE_URL` there to point the app at your backend without a rebuild; empty = `/api` on the
page's site. Inside the shell every MFE runs on the shell's page, so they all use the **shell's** `env.js`; an MFE's
own `env.js` is only used when it runs alone.

## Routing: `shell/public/env.mfe.js`

```js
window.envMfe = [
  { id: "@org/auth",     path: "/auth", isAuth: true, url: "http://localhost:5176/auth.js", render: "mfe-body" },
  { id: "@org/forms",    path: "/forms",    url: "http://localhost:5177/forms.js",    render: "mfe-body" },
  { id: "@org/profile",  path: "/profile",  url: "http://localhost:5178/profile.js",  render: "mfe-body" },
];
```

- `id` – single-spa application name · `path` – the address (`http://localhost:9000/forms` → `/forms`) · `url` – the MFE build ·
  `render` – a **fixed slot of the shell layout**; the MFE mounts there.
- The places are part of the shell layout, not of the config: `shell.tsx` has a plain `<div id="mfe-body" />` inside
  `AppLayout`'s `<main>`. All page MFEs share `mfe-body` (one at a time; single-spa unmounts the old one first).
  `syncMfes()` runs in an effect after that div is on screen (and after every sign in / out).
- A widget (a small part of the page) gets its own fixed slot in the layout, for example
  `<div id="mfe-header-widget" />` in the header, and an entry **without `path`** — it is on whenever the user
  is signed in: `{ id: "@org/clock", url: ".../clock.js", render: "mfe-header-widget" }`.
- The file is loaded by `shell/index.html` before the app, so each environment can change it without a rebuild.
- `shell/src/mfe.ts` registers every entry: active when signed in and the address is its path; the module
  is imported from its `url` the first time; `render` goes to the MFE as `customProps.domElementId`.

## Session → menu (a signal)

`shell/src/session.ts` has `navSignal`, passed in the config as `menuNavigation: navSignal`; the provider shows
every new value at once (`null` = menu skeleton). `startMenuSync()` (started in `shell.tsx`) fills it:

- start: the provider restores `ORG-TOKEN` / `ORG-AUTH_USER` from sessionStorage → signed in → menu request
- sign in in the **auth MFE** (`startSession` there) → `SESSION_EVENT` → the shell's library copy reads the session → menu request
- sign out (`signOut`, the shell's user menu) → `navSignal` back to `null`, page MFE unmounted, auth MFE mounted again

## Every project stands alone (no shared folder)

The shell and each MFE have their own copies of what they need, so each one can live in its own repository and
build with its own Docker context:

| File | shell | auth | forms | profile |
| --- | --- | --- | --- | --- |
| `src/config.ts` (app key `ORG`, `MS_URLS` (api, events, main, reports, sor, tms, util)) + `src/app-init/` (signals: `themesSignal`, `supportLangSignal`, `companySignal`, and the service that fills them) | ✓ (+ shell parts, `navSignal`, `companySignal`) | ✓ (+ `companySignal`) | ✓ (+ `companySignal`) | ✓ (+ `companySignal`) |
| `public/env.js` (`window.env`: `REACT_APP_ORG_API_BASE_URL` …, loaded by `index.html`) | ✓ (used by every MFE inside the shell) | ✓ (alone) | ✓ (alone) | ✓ (alone) |
| `src/mfe-page.tsx`, `src/mfe-lifecycles.ts` | – | ✓ | ✓ | ✓ |

From **sor** (`MS_URLS.sor` → `<API_BASE_URL>/org-sor`, the real service — no fake backend): `/company-details` (its `locales` are the supported languages),
`/content-load?query=theme.<company theme>`, `/content-load?query=locales.<code>`, `POST /auth-signin` (auth MFE). From **utils**
(`MS_URLS.util` → `<API_BASE_URL>/org-util`): `/authorization/<persona>?roles=<roles>` (the shell's menu).
Inside the shell an MFE asks the shell's `/api`, so sor's locale content must hold the shell groups and every MFE group.

Keep the common parts the same in every project: `appNameKey` (`ORG`, so all read the same `ORG-THEME` / `ORG-LANG` /
`ORG-LAYOUT_CHOICE`).

**Backend data is a signal** in every config: `theme: themesSignal` (sor `/content-load?query=theme.<company theme>`, requested after the company details: the light + dark theme, told apart by isDark) and
and `companyDetails: companySignal` + `supportLanguages: supportLangSignal` (set from the company details `locales`) (the shell: the brand — no appName /
logos in its config; every MFE: its theme name). The theme name is `theme`, else `tenant`, else `"default"`
(`readCompanyThemeName`, `DEFAULT_COMPANY_THEME` on a failed request); the theme JSON is requested for that name. The
shell fills them in `session.ts`, each MFE in `startConfigData()` (`src/app-init/app-init.service.ts`, started by `mfe-page.tsx`; the signals are in `src/app-init/app-init-signals.ts`).

**No double loading:** the shell and every MFE load the languages, themes, texts and company details with
`AppHttp.GetShared(...)`. It shares one request per URL + params between all library copies on the page, so when the
shell already loaded (or is loading) them, an MFE uses that reply instead of calling again; alone it calls itself.

**Languages** come from the `locales` of the company details (`{ "data": { "appName", "companyName", "logoUrl", "faviconUrl", "tenant", "locales": [{ "id": "en-US", "name": "English", "dir": "ltr", "active": true }, ...] } }`):
`setCompanyDetails` (run by the provider for every `companyDetails` value) turns them into the language list, so there is no language request.
**Saved details (MFE only):** `setCompanyDetails` saves the details in localStorage (`ORG-COMPANY_DETAILS`) and the library saves the theme pair
(`ORG-THEME_DATA`). The shell and the spa always call the API; an MFE (`app-init.service.ts`) uses `readSavedCompanyDetails()` and
`readThemePair()` first and calls sor only for what is missing (for example when it runs alone). Inside the shell the MFE asks
the shell's site (`/api` is relative to the page); alone it asks its own site's `/api`.

**Layout choice** (app / aside) lives in the library: `layoutChoiceSignal` and `changeLayoutChoice()`. The shell's
Settings page and the ⚙ settings dialog (`layout.showLayoutChoice: true` in `shell/src/config.ts`) call `changeLayoutChoice`, the shell renders `AppLayout` or `AsideLayout` from `layoutChoiceSignal`, and every MFE's
`mfe-page.tsx` copies it into `isAsideLayoutSignal` (HeadLayout below the header, or at the very top). No
layout-choice file in the projects.

Texts come from sor `/content-load?query=locales.<code>` (the groups inside: `{ "ui": {...}, "settings": {...} }`),
only for the languages the library asks for:

```ts
// config.ts: a plain function, no signal. shared-lib-web calls it for the language it needs and caches the result.
async function loadLocaleLangCode(languageCode: string): Promise<LocaleModule> {
  const query = `locales.${languageCode}`;
  const reply = await AppHttp.GetShared(`${MS_URLS.sor}/content-load`, { query: query });
  return unwrapData(reply) as LocaleModule;
}
export const config: UiConfig = { /* ... */ locale: loadLocaleLangCode };
```

## Theme and language

Every MFE renders `<SharedWebUiProvider type="mfe" config={config}>` (its own `src/config.ts`) (no app layout, only page layouts; no menu or
branch calls), which
applies `ORG-THEME` / `ORG-LANG` from localStorage when it mounts. Each MFE bundles its own copy of the library, so
the library fires a window event when a preference is saved (`PREFERENCE_EVENT`); every copy follows it at once:
change the language in the shell's settings dialog and the open MFE switches too (and the other way round).
The same works for the layout and the menu mode: pick "Aside layout" or "Mega menu" on the Settings page and the shell switches at once (the open MFEs follow). `#mfe-body` is one element that moves between the two layouts, so the open MFE stays mounted.

## Builds

Each MFE builds as ONE ES module + CSS (`dist/forms.js`, `dist/forms.css`) with React and shared-lib-web bundled in.
The MFE loads its CSS itself before its first mount. Deploy the `dist/` folders anywhere and put their URLs in
`env.mfe.js`.
