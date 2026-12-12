---
name: react-web
description: >
  Pure React (Vite, no Next.js) + daisyUI module conventions for apps on shared-lib-web: module
  page/list/form/view, hooks (data/types/validation/service/service-http/service-load), AppHttp,
  Type* props from top-level builder functions, TypeDataView lists, TypeDrawer edit flow with the
  screen action in query params. No router — pages come from useCurrentPage(). Use with
  shared-lib-web-skill.md (library usage) and dff-code-style-skill.md (code style).
---

# React (Web) + daisyUI module conventions

Stack: React 19 (Vite, plain React — no Next.js) · daisyUI/Tailwind · signals · `shared-lib-web` · `dff-util`

The app shell, controls, page blocks, skeletons, `AppHttp` and `AppStorage` come from `shared-lib-web` (see
`shared-lib-web-skill.md`). This skill is about how a **module** (one feature screen) is organized. There is **no
router**: `app.tsx` maps the current page (`useCurrentPage()`) to a module page component. No Next.js, no App Router,
no file-based routing, no react-router-dom.

Reference module: `example/src/modules/profiles/users/` (and the same in `example-basic/`).

---

## Folder structure

`.ts` = TypeScript only (no JSX). `.tsx` = view / HTML. Same basename as the matching `.tsx` (import `./{module}.list.ts`).

```
app.tsx                               ← PAGES map (menu href → <ModulePage />) + permission check, once for all pages
modules/{path}/
├── {module}.page.tsx                 ← list + TypeDrawer (view / form) + TypeConfirm; applies the screen action
├── components/                       ← list + form + view + grid
│   ├── {module}.list.ts              ← list TypeScript (filters, TypeDataView props, handlers)
│   ├── {module}.list.tsx             ← list HTML
│   ├── {module}.form.ts              ← form TypeScript (useForm, top-level prop builders, handlers)
│   ├── {module}.form.tsx             ← form HTML
│   ├── {module}.view.ts              ← view TypeScript
│   ├── {module}.view.tsx             ← view HTML
│   └── {module}.grid.ts              ← TypeDataView ColumnDef columns / TypeTable columns + cell renderers
└── hooks/                            ← TypeScript
    ├── data.ts                       ← init / default values
    ├── types.ts                      ← all types
    ├── validation.ts                 ← form rules
    ├── service.ts                    ← popup / edit-mode / screen-action signals (not HTTP)
    ├── service-http.ts               ← all HTTP calls + their loading signals
    └── service-load.ts               ← all option / load calls + option / loading signals
```

From `shared-lib-web` (ALWAYS use, never local copies): page blocks `HeadLayout`, `ArticleLayout`, `ContentLayout`,
`GridLayout`, `FloatLayout`; skeletons `SkeletonPage`, `SkeletonForm`, `SkeletonTable` …; controls `TypeInput`,
`TypeSelect`, `TypeSwitch`, `TypeButton`, `TypeDataView`, `TypeDrawer`, `TypeConfirm` …

**This structure is mandatory, not illustrative.** Before implementation, inspect the target module and the closest analogous module. Preserve existing paths, filenames, and separation of concerns; do not move, rename, flatten, delete, consolidate, or duplicate files unless explicitly requested. Types belong in `hooks/types.ts`, defaults in `hooks/data.ts`, validation in `hooks/validation.ts`, HTTP in `hooks/service-http.ts`, option loading in `hooks/service-load.ts`, UI state in `hooks/service.ts`, non-JSX component logic in matching `.ts` files, and JSX in matching `.tsx` files. Do not create alternate `services/`, `models/`, `utils/`, or component locations for these concerns.

---

## Call and callback rules

- Never nest functions. Every handler, mapper, promise callback, effect callback, timer callback, and builder is
  declared at top level and passed by name.
- Never pass a newly created object or array directly to a method. Create the object or array as a named variable
  first, then pass that variable.
- Never pass a constructor, helper call, expression, or awaited chain into another method:
  `method(new Value())`, `method(buildValue())`, `method(await loadValue())`, and `method({ ... })` are prohibited.
- Avoid callback hell. Prefer `async` / `await`, top-level callback names, `for...of`, and small named functions.
- For React arrays, do not use `.map((item) => <Row />)`; build rows with a top-level `buildRows(items)` function
  and a `for...of` loop. Do not use inline event arrows; use `dataValue` plus top-level handlers
  (`readDataValue(event)`).
- `useEffect` gets a top-level function and a constant dependency list: `useEffect(loadUserListOnMount, RUN_ONCE)`.

```ts
// WRONG
await saveUser({ id: id, name: readName() });
items.map((item) => <UserRow user={item} />);
loadUsers().then((users) => saveUsers(users).then(updateRows));
useEffect(() => { applyScreenAction(); }, []);

// RIGHT
const name = readName();
const body = { id: id, name: name };
const saved = await saveUser(body);
const rows = buildUserRows(items);
const users = await loadUsers();
await saveUsers(users);
const RUN_ONCE: never[] = [];
useEffect(applyScreenAction, RUN_ONCE);
```

---

## Page entry (permission + skeleton)

Auth and permission are checked **once, in `app.tsx`** — never in module pages. Each module page is one entry of the
`PAGES` map; the key is the `href` of the backend menu item. `AppLayout` / `AsideLayout` already wrap the page in
`Suspense` with `SkeletonPage`. Permissions come from the menu (`navSignal`), so show `SkeletonPage` while it loads
(`navigationLoadingSignal`): without a menu every page is allowed.

```tsx
// app.tsx
import { PageNotFound, PermissionDenied, SkeletonPage, navigationLoadingSignal, screenAccessSignal, useCurrentPage } from "shared-lib-web";
import { UserPage } from "./modules/profiles/users/user.page.tsx";

const PAGES: Record<string, ReactElement> = {
  "/profiles": <UserPage />,
};
const notFound = <PageNotFound />;
const denied = <PermissionDenied />;
const pageLoading = <SkeletonPage />;

/** Skeleton while the menu loads, PermissionDenied without read permission, else the page. */
function readAllowedPage(pageElement: ReactElement): ReactElement {
  if (navigationLoadingSignal.value) {
    return pageLoading;
  }
  return screenAccessSignal.value.read ? pageElement : denied;
}

// inside App():
const page = useCurrentPage();
const pageElement = PAGES[page] ?? notFound;
const allowedPage = readAllowedPage(pageElement);
<AppLayout headerEnd={userMenu}>
  <Fragment key={page}>{allowedPage}</Fragment>
</AppLayout>
```

In a **microfrontend** the module page is rendered as it is (no permission check): an MFE has no menu, so
`screenAccessSignal` always allows there. The shell checks `read` before it mounts the MFE and shows `<PermissionDenied />`
itself (`example-mfe/shell/src/mfe.ts`, `shell.tsx`).

---

## Module page (list + side drawer)

The screen action lives **only here** — never in list / form / view. It is kept in the address bar as query params,
so a refresh or a shared link reopens the same popup (no redirect, no storage).

| Address | Result |
|--------|--------|
| no `userId` / `mode` | drawer closed (list only) |
| `?userId=42` or `?userId=42&mode=view` | open view |
| `?userId=42&mode=edit` | open form (edit) |
| `?mode=add` | open form (new / add) |

```tsx
// user.page.tsx
import { useEffect } from "react";
import { SkeletonForm, TypeConfirm, TypeDrawer, useUi } from "shared-lib-web";
import { UserForm } from "./components/user.form.tsx";
import { UserList } from "./components/user.list.tsx";
import { UserView } from "./components/user.view.tsx";
import {
  SelectedUser, applyScreenAction, closeUserDeleteConfirm, closeUserPopup, handleUserDeleteConfirm,
  userDeleteConfirmOpen, userIsEditMode, userIsPopupOpen,
} from "./hooks/service.ts";
import { userDeleteIsLoading } from "./hooks/service-http.ts";

const RUN_ONCE: never[] = [];

export function UserPage() {
  const { t } = useUi();
  useEffect(applyScreenAction, RUN_ONCE);
  const selectedUser = SelectedUser.value;
  const formElement = selectedUser ? <UserForm key={selectedUser.id || "new"} /> : <SkeletonForm />;
  const titleKey = userIsEditMode.value ? "user.editTitle" : "user.viewTitle";
  return (
    <>
      <UserList />
      <TypeDrawer isOpen={userIsPopupOpen.value} title={t(titleKey)} subTitle={selectedUser?.email} onClose={closeUserPopup}>
        {userIsEditMode.value ? formElement : <UserView />}
      </TypeDrawer>
      <TypeConfirm
        isOpen={userDeleteConfirmOpen.value}
        title={t("user.deleteTitle")}
        message={t("user.deleteText")}
        tone="error"
        isLoading={userDeleteIsLoading.value}
        onConfirm={handleUserDeleteConfirm}
        onCancel={closeUserDeleteConfirm}
      />
    </>
  );
}
```

---

## hooks/ — required files

### `hooks/types.ts` — types only
### `hooks/data.ts` — init values only

```ts
export const userInitValues: UserType = { id: "", name: "", email: "", /* … */ };

export function getDefaultUser(): UserType {
  return { ...userInitValues };
}
```

### `dff-util` and `shared-lib-web` helpers first

Use shared `dff-util` exports instead of local duplicates:

```ts
import {
  AppAddDays,
  AppCode,
  AppCodeByType,
  AppDaysBack,
  AppRandomString,
  AppUUID4,
  CallCurrencyConvert,
  CallLangText,
  ConstKeys,
  ConstValue,
  Countries,
  DateAndTime,
  DateTime12HrFormat,
  DateTime24HrFormat,
  DecodeBase64,
  DecodeURL,
  EncodeBase64,
  EncodeURL,
  LangCountryCode,
  QueryCond,
  RegExp,
  SafeDecode,
  SafeEncode,
  TimeAgo,
  TruncateText,
  languages,
  toCamelCase,
  toEntityMapper,
  toLowerCase,
  toPascalCase,
  toSchemaMapper,
  toSnakeCase,
  toUpperCase,
  toViewMapper,
} from "dff-util";
import type {
  CountryType,
  FileType,
  KeyValueType,
  LangCountryType,
  LangDirType,
  LanguageType,
  OptionType,
  OrderType,
  RequestBodyType,
  RequestByIdType,
  RequestQueryType,
  ResponseType,
  SearchType,
  ThemeType,
} from "dff-util";
```

- Request/response types: `ResponseType`, `SearchType`, `KeyValueType`, `RequestBodyType`, `RequestQueryType`, `RequestByIdType` (also re-exported by `shared-lib-web`)
- File/options/domain types: `FileType`, `OptionType`, `CountryType`, `LanguageType`, `LangCountryType`, `LangDirType`, `OrderType`, `ThemeType`
- Constants: `ConstValue.ASC`, `ConstValue.DESC`, `ConstValue.LTR`, `ConstValue.RTL`, `ConstValue.LIGHT`, `ConstValue.DARK`, `ConstValue.EMPTY`
- Message keys: use `ConstKeys.*`; common validation keys are `REQUIRED`, `MIN_LENGTH_REQUIRED`, `MAX_LENGTH_EXCEED`, `INVALID_EMAIL`, `INVALID_PHONE`, `FIELD_MUST_BE_NUMERIC`, `FIELD_MUST_BE_ALPHABETIC`, `FIELD_MUST_BE_ALPHANUMERIC`, `PASSWORD_TOO_WEAK`, `INVALID_URL`, `FILE_TOO_LARGE`, `WENT_WRONG`
- Patterns: use `RegExp.EMAIL`, `RegExp.DIGITS_ONLY`, `RegExp.ALPHABETS_ONLY`, `RegExp.ALPHA_NUMERIC`, `RegExp.URL`, `RegExp.PHONE_US`, `RegExp.STRONG_PASSWORD`, `RegExp.DATE_YYYY_MM_DD`, `RegExp.TIME_HH_MM`, `RegExp.ISO_DATETIME`, `RegExp.UUID_V4`, `RegExp.AMOUNT_DECIMAL`, `RegExp.PERCENTAGE`; `shared-lib-web` `SharedRegExp` adds `MOBILE_10`, `PERSON_NAME`, `ADDRESS_TEXT`, `UPPER_ALPHA_NUMERIC`
- Lists and locale helpers: use `Countries`, `languages`, `LangCountryCode`, `CallLangText`, and `CallCurrencyConvert` for country/language/currency flows instead of hardcoded arrays or ad hoc locale maps
- Option helpers from `shared-lib-web`: `readCountryOptions()`, `readTelCodeOptions()`, `readTelCode("IN")`, `readLanguageOptions()`, and `toOptionTypes(readResponseRows(reply))` for backend rows
- Utility functions: use `AppUUID4`, `AppRandomString`, `AppCode`, `AppCodeByType`, `AppDaysBack`, `AppAddDays`, `TruncateText`, `DateTime24HrFormat`, `DateTime12HrFormat`, `DateAndTime`, `TimeAgo`, `EncodeBase64`, `DecodeBase64`, `EncodeURL`, `DecodeURL`, `SafeEncode`, `SafeDecode`, `QueryCond`
- Case and mapper helpers: use `toCamelCase`, `toSnakeCase`, `toPascalCase`, `toUpperCase`, `toLowerCase`, `toViewMapper`, `toEntityMapper`, `toSchemaMapper` when converting API/entity/view shapes

This stack requires the npm package **`dff-util`**. Before adding any type, method, conversion, mapper, constant, message key, pattern, static dataset, formatter, parser, or helper, inspect the installed package exports (of `dff-util` and `shared-lib-web`) and the version declared by the target project. If an equivalent export exists, it **MUST** be imported directly. Local duplicates, copied implementations, pass-through wrappers, and hardcoded equivalents are prohibited. Create a local implementation only when no package equivalent exists and the behavior is module-specific.

This check is mandatory for all four of the following before writing anything new:
- **Constants** — check `ConstValue` (and similar) in `dff-util` before declaring a local constant.
- **Patterns** — check `RegExp.*` in `dff-util` and `SharedRegExp` in `shared-lib-web` before writing a local regex literal.
- **Functions** — check `dff-util` methods/mappers (e.g. `toViewMapper`, `toEntityMapper`, date/encoding helpers) and `shared-lib-web` utilities before writing a local helper function.
- **Keys and messages** — check `ConstKeys.*` in `dff-util` before adding a local message key or hardcoded string.

Only create a local constant, pattern, function, key, or message when neither package has an equivalent; keep the local addition module-specific and minimal.

Do not create module-local copies of common messages, max length keys, regex patterns, country/language lists, request types, response envelope types, date/text helpers, encoding helpers, query parsers, or case/entity mappers. HTTP always goes through `AppHttp` from `shared-lib-web`; never `dff-util` `Http`, `fetch` or axios directly.

### `hooks/validation.ts` — form rules only

Messages **always** `ConstKeys.*`; patterns **always** `RegExp.*` (or `SharedRegExp.*`) when one exists — never raw strings or inline common regexes.

```ts
export const userValidation = {
  name: { required: { value: true, message: ConstKeys.REQUIRED } },
  email: {
    required: { value: true, message: ConstKeys.REQUIRED },
    pattern: { value: RegExp.EMAIL, message: ConstKeys.INVALID_EMAIL },
  },
  phone: {
    required: { value: true, message: ConstKeys.REQUIRED },
    pattern: { value: RegExp.DIGITS_ONLY, message: ConstKeys.INVALID_PHONE },
    minLength: { value: 10, message: ConstKeys.MIN_LENGTH_REQUIRED },
    maxLength: { value: 15, message: ConstKeys.MAX_LENGTH_EXCEED },
  },
  telCode: { required: { value: true, message: ConstKeys.REQUIRED } },
  country: { required: { value: true, message: ConstKeys.REQUIRED } },
  role: { required: { value: true, message: ConstKeys.REQUIRED } },
  languages: { required: { value: true, message: ConstKeys.REQUIRED } },
  password: {
    required: { value: true, message: ConstKeys.REQUIRED },
    pattern: { value: RegExp.STRONG_PASSWORD, message: ConstKeys.PASSWORD_TOO_WEAK },
    minLength: { value: 8, message: ConstKeys.MIN_LENGTH_REQUIRED },
  },
};
```

### `hooks/service-http.ts` — all HTTP calls

`service-http.ts` contains **all HTTP calls and their loading signals** for the module: list, save, entity-by-id, status, delete, restore, export, upload, and any other API action. Do not put HTTP calls in `service.ts`, `service-load.ts`, components, list/form/view logic files, or page files. Service URLs come from `MS_URLS` in the app's `config.ts`. Outside components translate with `translate()`, not `t()`.

```ts
// hooks/service-http.ts
import { signal } from "@preact/signals-react";
import { AppHttp, ShowToast, readErrorMessage, readResponseRows, uploadToSignedUrl, type FileType, type ResponseType, type SearchType } from "shared-lib-web";
import { MS_URLS } from "../../../../config.ts";
import type { UserType } from "./types.ts";

export const userListIsLoading = signal(false);
export const userRows = signal<UserType[]>([]);

export async function userListCall(params: SearchType): Promise<void> {
  try {
    userListIsLoading.value = true;
    const reply = await AppHttp.Get<ResponseType>(`${MS_URLS.main}/profile/search`, params);
    userRows.value = readResponseRows(reply) as UserType[];
  } catch (error) {
    const message = readErrorMessage(error);
    ShowToast(message, "warning");
  } finally {
    userListIsLoading.value = false;
  }
}
```

```ts
// hooks/service-http.ts
export const userSaveIsLoading = signal(false);

export async function userSaveCall(params: UserType): Promise<UserType | undefined> {
  try {
    userSaveIsLoading.value = true;
    return await AppHttp.Post<UserType>(`${MS_URLS.main}/profile/save`, params);
  } catch (error) {
    const message = readErrorMessage(error);
    ShowToast(message, "warning");
    return undefined;
  } finally {
    userSaveIsLoading.value = false;
  }
}
```

```ts
// hooks/service-http.ts — file upload: ask the backend for signed URLs, then PUT the file
export async function uploadUserFile(file: File): Promise<FileType> {
  const body = { fileName: file.name };
  const reply = await AppHttp.Post<{ data: { upload: string; download: string } }>(`${MS_URLS.util}/s3/upload-url`, body);
  return await uploadToSignedUrl(file, reply.data.upload, reply.data.download);
}
```

```ts
// hooks/service-load.ts — all option/load calls and option/loading signals
import { signal } from "@preact/signals-react";
import { AppHttp, ShowToast, readCountryOptions, readErrorMessage, readLanguageOptions, readResponseRows, toOptionTypes, type OptionType } from "shared-lib-web";

export const languageOptions = signal<OptionType[]>([]);
export const countryOptions = signal<OptionType[]>([]);
export const roleOptions = signal<OptionType[]>([]);
export const roleIsLoading = signal(false);

/** Static lists from dff-util data. */
export function languageLoadCall(): void {
  languageOptions.value = readLanguageOptions();
}

export function countryLoadCall(): void {
  countryOptions.value = readCountryOptions();
}

/** Backend-controlled options: GET `${config.http.loadUrl}/ROLES`. */
export async function roleLoadCall(): Promise<void> {
  try {
    roleIsLoading.value = true;
    const reply = await AppHttp.Load("ROLES");
    const rows = readResponseRows(reply);
    roleOptions.value = toOptionTypes(rows);
  } catch (error) {
    const message = readErrorMessage(error);
    ShowToast(message, "warning");
    roleOptions.value = [];
  } finally {
    roleIsLoading.value = false;
  }
}
```

```ts
// hooks/service.ts — popup / edit-mode / screen-action state only; no HTTP calls of its own
import { signal } from "@preact/signals-react";
import { readQueryParams, setQueryParams } from "shared-lib-web";
import { getDefaultUser } from "./data.ts";
import { userByIdCall } from "./service-http.ts";
import type { UserType } from "./types.ts";

export const USER_ID_PARAM = "userId";
export const USER_MODE_PARAM = "mode";
export const userIsPopupOpen = signal(false);
export const userIsEditMode = signal(false);
export const userSelectedId = signal<string | undefined>(undefined);
export const SelectedUser = signal<UserType | null>(null);

/** Opens the popup that the address asks for: ?mode=add, ?userId=42(&mode=view) or ?userId=42&mode=edit. */
export function applyScreenAction(): void {
  const params = readQueryParams();
  const id = params[USER_ID_PARAM];
  const mode = params[USER_MODE_PARAM];
  if (mode === "add") {
    void editModeUpdate(undefined, "add");
    return;
  }
  if (id) {
    const editMode = mode === "edit" ? "edit" : undefined;
    void editModeUpdate(id, editMode);
  }
}

/** Opens or closes the drawer in view, edit or add mode, and keeps ?userId / ?mode in the address. */
export async function editModeUpdate(id?: string, mode?: "edit" | "add"): Promise<void> {
  if (mode === "add") {
    SelectedUser.value = getDefaultUser();
    userSelectedId.value = undefined;
    userIsEditMode.value = true;
    userIsPopupOpen.value = true;
    setQueryParams({ [USER_ID_PARAM]: undefined, [USER_MODE_PARAM]: "add" });
    return;
  }
  if (id) {
    userSelectedId.value = id;
    userIsEditMode.value = mode === "edit";
    userIsPopupOpen.value = true;
    SelectedUser.value = null;
    const modeValue = mode === "edit" ? "edit" : "view";
    setQueryParams({ [USER_ID_PARAM]: id, [USER_MODE_PARAM]: modeValue });
    const user = await userByIdCall(id);
    SelectedUser.value = user ?? null;
    return;
  }
  userSelectedId.value = undefined;
  userIsEditMode.value = false;
  userIsPopupOpen.value = false;
  SelectedUser.value = null;
  setQueryParams({ [USER_ID_PARAM]: undefined, [USER_MODE_PARAM]: undefined });
}

/** Closes the drawer. Usable directly as a click handler. */
export function closeUserPopup(): void {
  void editModeUpdate(undefined);
}
```

Never use raw `fetch` / axios — only `AppHttp`.

---

## Form / view — props from top-level builders, spread into Type*

Logic in `components/{module}.form.ts` / `{module}.view.ts`. HTML in `components/{module}.form.tsx` / `{module}.view.tsx`. Same basename; `.tsx` imports `./{module}.form.ts`.

Each control's props object comes from a **top-level builder function** typed with the control's props type
(`TypeInputProps<T>`, `TypeSelectProps<T>`, `TypeButtonProps` …). No `useMemo(() => ({ ... }))`, no inline objects,
no inline arrows. Submit with `form.handleSubmit(topLevelHandler)`.

```ts
// components/user.form.ts — TypeScript only
import { ShowToast, translate, useUi, type TranslateFunction, type TypeButtonProps, type TypeInputProps, type TypeSelectProps } from "shared-lib-web";
import type { FormEventHandler } from "react";
import { useForm, type Control } from "react-hook-form";
import { getDefaultUser } from "../hooks/data.ts";
import { SelectedUser, closeUserPopup, editModeUpdate } from "../hooks/service.ts";
import { userSaveCall, userSaveIsLoading } from "../hooks/service-http.ts";
import { roleOptions } from "../hooks/service-load.ts";
import type { UserType } from "../hooks/types.ts";
import { userValidation } from "../hooks/validation.ts";

export interface UserFormModel {
  nameProps: TypeInputProps<UserType>;
  roleProps: TypeSelectProps<UserType>;
  saveProps: TypeButtonProps;
  cancelProps: TypeButtonProps;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export async function handleUserSave(values: UserType): Promise<void> {
  const savedUser = await userSaveCall(values);
  if (!savedUser) {
    return;
  }
  const message = translate("user.saved");
  ShowToast(message, "success");
  await editModeUpdate(savedUser.id);
}

function buildNameProps(control: Control<UserType>, t: TranslateFunction): TypeInputProps<UserType> {
  return { control: control, name: "name", label: t("user.name"), rules: userValidation.name };
}

function buildRoleProps(control: Control<UserType>, t: TranslateFunction): TypeSelectProps<UserType> {
  return { control: control, name: "role", label: t("user.role"), options: roleOptions.value, rules: userValidation.role };
}

function buildSaveProps(t: TranslateFunction, isLoading: boolean): TypeButtonProps {
  return { action: "primary", type: "submit", label: t("user.save"), icon: "Save", isLoading: isLoading };
}

function buildCancelProps(t: TranslateFunction): TypeButtonProps {
  return { action: "ghost", label: t("user.cancel"), icon: "X", onPress: closeUserPopup };
}

export function useUserForm(): UserFormModel {
  const { t } = useUi();
  const defaultUser = getDefaultUser();
  const defaultValues = SelectedUser.value ?? defaultUser;
  const formOptions = { defaultValues: defaultValues };
  const form = useForm<UserType>(formOptions);
  const control = form.control;
  const isSaving = userSaveIsLoading.value;
  const onSubmit = form.handleSubmit(handleUserSave);
  return {
    nameProps: buildNameProps(control, t),
    roleProps: buildRoleProps(control, t),
    saveProps: buildSaveProps(t, isSaving),
    cancelProps: buildCancelProps(t),
    onSubmit: onSubmit,
  };
}
```

```tsx
// components/user.form.tsx — view / HTML
import { TypeButton, TypeInput, TypeSelect } from "shared-lib-web";
import { useUserForm } from "./user.form.ts";

export function UserForm() {
  const { nameProps, roleProps, saveProps, cancelProps, onSubmit } = useUserForm();
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2">
      <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
        <TypeInput {...nameProps} />
        <TypeSelect {...roleProps} />
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <TypeButton {...cancelProps} />
        <TypeButton {...saveProps} />
      </div>
    </form>
  );
}
```

Rules:
- Always use the `shared-lib-web` controls (`TypeInput`, `TypeSelect`, `TypeSwitch`, `TypeButton`, `TypeDate`, `TypeList`, `TypeLang`, `TypeUpload`, …)
- Dropdown options come from `hooks/service-load.ts` signals: `readCountryOptions()` / `readLanguageOptions()` / dff-util `Countries` / `languages` for static lists and `AppHttp.Load` + `toOptionTypes` for backend-controlled option sets
- Validation from `hooks/validation.ts` (`ConstKeys` messages and `RegExp` / `SharedRegExp` patterns only); defaults from `hooks/data.ts` (`userInitValues` / `getDefaultUser()`)
- Every HTTP action used by form/view/list is exported from `hooks/service-http.ts`; never put HTTP calls in components or `hooks/service.ts`.
- A form shown in a drawer gets `key={user.id || "new"}` so `useForm` starts fresh for each user.

---

## List / grid page

`components/{module}.list.ts` + `{module}.list.tsx`. Columns in `components/{module}.grid.ts`. Lists use
**`TypeDataView`** (TanStack Table + Virtual) or the simpler `TypeTable` — never AG Grid.

```ts
// components/user.grid.ts — TypeScript only: TanStack columns and cell renderers
import type { CellContext, ColumnDef } from "@tanstack/react-table";
import { translate, type TranslateFunction } from "shared-lib-web";
import type { UserType } from "../hooks/types.ts";

export function renderUserRoleCell(context: CellContext<UserType, unknown>): string {
  const roleKey = `roles.${context.row.original.role}`;
  return translate(roleKey);
}

export function buildUserColumns(t: TranslateFunction): ColumnDef<UserType>[] {
  return [
    { accessorKey: "name", header: t("user.name"), size: 240 },
    { accessorKey: "email", header: t("user.email") },
    { accessorKey: "role", header: t("user.role"), cell: renderUserRoleCell },
  ];
}
```

```ts
// components/user.list.ts — TypeScript only
import { useEffect, type ChangeEvent } from "react";
import { useUi, type SearchType, type TypeButtonProps, type TypeDataViewProps, type TypeFilterProps, type TypeSearchProps } from "shared-lib-web";
import { userListCall, userListIsLoading, userRows } from "../hooks/service-http.ts";
import { roleLoadCall, roleOptions } from "../hooks/service-load.ts";
import { editModeUpdate, userRoleFilter, userSearchText } from "../hooks/service.ts";
import type { UserType } from "../hooks/types.ts";
import { buildUserColumns } from "./user.grid.ts";

const RUN_ONCE: never[] = [];

export interface UserListModel {
  titleText: string;
  searchProps: TypeSearchProps;
  roleFilterProps: TypeFilterProps;
  addProps: TypeButtonProps;
  dataViewProps: TypeDataViewProps<UserType>;
}

export function loadUserListOnMount(): void {
  void roleLoadCall();
  const searchParams: SearchType = { limit: 50, skip: 0 };
  void userListCall(searchParams);
}

export function handleUserSearchChange(event: ChangeEvent<HTMLInputElement>): void {
  userSearchText.value = event.currentTarget.value;
}

export function handleRoleFilterChange(event: ChangeEvent<HTMLSelectElement>): void {
  userRoleFilter.value = event.currentTarget.value;
}

export function handleUserAddClick(): void {
  void editModeUpdate(undefined, "add");
}

export function handleUserRowClick(user: UserType): void {
  void editModeUpdate(user.id);
}

export function readUserRowId(user: UserType): string {
  return user.id;
}

export function useUserList(): UserListModel {
  const { t } = useUi();
  useEffect(loadUserListOnMount, RUN_ONCE);
  const columns = buildUserColumns(t);
  return {
    titleText: t("user.title"),
    searchProps: { name: "search", label: t("ui.search"), value: userSearchText.value, onChange: handleUserSearchChange },
    roleFilterProps: { label: t("user.role"), options: roleOptions.value, value: userRoleFilter.value, onChange: handleRoleFilterChange },
    addProps: { action: "primary", size: "lg", label: t("user.add"), icon: "Plus", isIconOnly: true, className: "btn-circle shadow-lg", onPress: handleUserAddClick },
    dataViewProps: {
      data: userRows.value,
      columns: columns,
      getRowId: readUserRowId,
      rendering: "client",
      height: "auto",
      loading: userListIsLoading.value,
      onRowClick: handleUserRowClick,
      initialState: { sorting: [] },
    },
  };
}
```

```tsx
// components/user.list.tsx — HTML
import { FloatLayout, HeadLayout, TypeButton, TypeDataView, TypeFilter, TypeSearch } from "shared-lib-web";
import { useUserList } from "./user.list.ts";

export function UserList() {
  const { titleText, searchProps, roleFilterProps, addProps, dataViewProps } = useUserList();
  const headerActions = (
    <>
      <TypeSearch {...searchProps} />
      <TypeFilter {...roleFilterProps} />
    </>
  );
  return (
    <div className="flex flex-col">
      <HeadLayout title={titleText} actions={headerActions} />
      <div className="mt-4">
        <TypeDataView {...dataViewProps} />
      </div>
      <FloatLayout>
        <TypeButton {...addProps} />
      </FloatLayout>
    </div>
  );
}
```

- Server paging / sorting: leave `rendering` as `"server"` and pass `rowCount`, `pagination` + `onPaginationChange`, `sorting` + `onSortingChange` (see the README `TypeDataView` section).
- Open row → `editModeUpdate(id)` (`onRowClick` gets the row object).
- Row action buttons carry the id in `dataValue` and call service methods (`userStatusCall`, etc.) from top-level handlers.

---

## View page

`components/{module}.view.ts` + `{module}.view.tsx`. Same basename; import `./{module}.view.ts`.

```ts
// components/user.view.ts — TypeScript only
import { canAccess, useUi, type TranslateFunction, type TypeButtonProps } from "shared-lib-web";
import { SelectedUser, editModeUpdate, openUserDeleteConfirm, userSelectedId } from "../hooks/service.ts";
import type { UserType } from "../hooks/types.ts";

export interface UserDetailRow {
  label: string;
  value: string;
}

export function handleUserEditClick(): void {
  const userId = userSelectedId.value;
  void editModeUpdate(userId, "edit");
}

export function buildUserDetails(user: UserType | null, t: TranslateFunction): UserDetailRow[] {
  if (!user) {
    return [];
  }
  return [
    { label: t("user.name"), value: user.name },
    { label: t("user.email"), value: user.email },
  ];
}

export function useUserView() {
  const { t } = useUi();
  const user = SelectedUser.value;
  const canUpdate = canAccess("update");
  const editProps: TypeButtonProps = { action: "primary", label: t("user.edit"), icon: "Pencil", disabled: !canUpdate, onPress: handleUserEditClick };
  const deleteProps: TypeButtonProps = { action: "error", isOutline: true, label: t("user.delete"), icon: "Trash2", onPress: openUserDeleteConfirm };
  const details = buildUserDetails(user, t);
  return { isLoading: user === null, details, editProps, deleteProps, canDelete: canAccess("delete") };
}
```

```tsx
// components/user.view.tsx — HTML
import { SkeletonForm, TypeButton } from "shared-lib-web";
import type { ReactElement } from "react";
import { useUserView, type UserDetailRow } from "./user.view.ts";

function buildDetailElements(details: UserDetailRow[]): ReactElement[] {
  const elements: ReactElement[] = [];
  for (const detail of details) {
    const element = (
      <div key={detail.label} className="flex flex-col gap-1 border-b border-base-300 py-2">
        <dt className="text-sm opacity-60">{detail.label}</dt>
        <dd className="font-medium">{detail.value || "—"}</dd>
      </div>
    );
    elements.push(element);
  }
  return elements;
}

export function UserView() {
  const { isLoading, details, editProps, deleteProps, canDelete } = useUserView();
  const detailElements = buildDetailElements(details);
  if (isLoading) {
    return <SkeletonForm fields={8} showTextArea={false} showSubmit={false} />;
  }
  return (
    <section className="flex flex-col gap-4">
      <dl>{detailElements}</dl>
      <div className="flex justify-end gap-2">
        {canDelete ? <TypeButton {...deleteProps} /> : null}
        <TypeButton {...editProps} />
      </div>
    </section>
  );
}
```

---

## No Nested Function Calls

Never pass a function call directly as an argument to another function call (no `abcd(xyz())`). Always assign the inner call's result to a named intermediate variable first, then pass that variable to the outer call.

```ts
// WRONG — nested call inside another call
abcd(xyz());
editModeUpdate(readQueryParam("userId"));

// CORRECT — intermediate variable first, then pass it
const mnt = xyz();
abcd(mnt);

const userId = readQueryParam("userId");
editModeUpdate(userId);
```

This applies everywhere — `hooks/*.ts`, `components/*.ts`/`.tsx`, module pages and `app.tsx`. One call per statement, each result named, no exceptions.

## Critical rules

| # | Rule |
|---|------|
| 1 | Page entry: one `PAGES` entry in `app.tsx` (key = menu href); `SkeletonPage` while `navigationLoadingSignal` is true, then `screenAccessSignal.value.read` → `<PermissionDenied />`; the layout's `Suspense` shows `SkeletonPage`. No router, no Next.js conventions |
| 2 | No auth / no screen-action handling inside list / form / view |
| 3 | `{module}.page` only: `applyScreenAction()` reads `?userId` / `?mode` (`view` / `edit` / `add`) with `readQueryParams()`; `editModeUpdate` writes them with `setQueryParams()` |
| 4 | Every module has `hooks/{data,types,validation,service,service-http,service-load}.ts` |
| 5 | `service-http.ts` contains all HTTP actions and loading signals; `service-load.ts` contains all load/option calls and option/loading signals; `service.ts` contains popup/edit-mode/screen-action state only |
| 6 | Dropdowns via `service-load.ts` option signals: `readCountryOptions()` / `readLanguageOptions()` (or dff-util `Countries` / `languages`) for static lists; `AppHttp.Load` + `toOptionTypes` for backend-controlled options |
| 7 | List/save/status/delete/upload/etc. via `service-http.ts` with `AppHttp.Get` / `Post` / `Put` / `Delete` / `uploadToSignedUrl`, `MS_URLS` from `config.ts`, and `dff-util` request/response types; errors → `readErrorMessage(error)` + `ShowToast` |
| 8 | UI controls always from `shared-lib-web` — props from top-level builder functions typed with `*Props`, then `{...props}`; never `useMemo` props |
| 9 | Form JSX stays simple: `<TypeInput {...emailProps} />` |
| 10 | List uses `HeadLayout` (title, `TypeSearch`, `TypeFilter`) + `TypeDataView` (or `TypeTable` in `GridLayout`) + `FloatLayout` add button; never AG Grid |
| 11 | List/form/view/grid live under `components/` — `.ts` logic, `.tsx` HTML, same basename, imports with extensions |
| 12 | View / form open in a `TypeDrawer` from the module page; delete asks with `TypeConfirm tone="error"` |
| 13 | Named exports only (`export function X`). Always `import { X }`. No `export default` / `import X from` — anywhere |
| 14 | Before adding a constant, pattern, function, key, or message, check `dff-util` and `shared-lib-web` first (`ConstValue`, `RegExp.*`, `SharedRegExp`, mapper/helper functions, `ConstKeys.*`); do not duplicate them locally |
| 15 | No nested function calls as arguments (no `abcd(xyz())`); assign to an intermediate variable first, then pass it (`const mnt = xyz(); abcd(mnt);`) |
| 16 | No Next.js, no App Router, no file-based routing, no react-router-dom — pages come from `useCurrentPage()` and change with `openPage()` / `PageLink` |

---

## Checklist

1. `hooks/types.ts` · `data.ts` · `validation.ts` · `service.ts` · `service-http.ts` · `service-load.ts`
2. `{module}.page.tsx` — `applyScreenAction` on mount (`?userId` / `?mode`) + `TypeDrawer` (view / form) + `TypeConfirm`
3. `components/{module}.list.ts` + `{module}.list.tsx` — `HeadLayout` filters + `TypeDataView` + `FloatLayout` add button
4. `components/{module}.form.ts` + `{module}.form.tsx` — top-level prop builders → Type* spreads, `form.handleSubmit(handler)`
5. `components/{module}.view.ts` + `{module}.view.tsx` — read-only details + edit / delete actions (`canAccess`)
6. `components/{module}.grid.ts` — `ColumnDef` columns and cell renderers
7. `app.tsx` — one `PAGES` entry (key = menu href); the backend menu has the matching item
8. `npm run check:style` prints `Code style OK`
