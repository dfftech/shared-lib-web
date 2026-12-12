// Shared test config: two LTR and one RTL language, loaders return plain objects.
import { signal } from "@preact/signals-react";
import { toNavigation, type LocaleModule, type MenuAccessType, type UiConfig } from "../src/index";

/** Valid test JWTs (no exp: JwtValid is true, so AppHttp does not regenerate). */
export const TEST_JWT_1 = "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1MSJ9.sig";
export const TEST_JWT_2 = "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1MiJ9.sig";
export const TEST_JWT_3 = "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJ1MyJ9.sig";

function loadEnglish(): Promise<LocaleModule> {
  const messages = {
    app: { name: "Test App" },
    nav: { home: "Home page", users: "Users", usersText: "All users of the app", settings: "Settings", group: "Group", secret: "Secret" },
    hello: "Hello {{name}}",
    REQUIRED: "Please fill this in",
  };
  return Promise.resolve({ default: messages });
}

function loadFrench(): Promise<LocaleModule> {
  const messages = { app: { name: "Appli test" }, nav: { users: "Utilisateurs" }, hello: "Bonjour {{name}}" };
  return Promise.resolve(messages);
}

function loadArabic(): Promise<LocaleModule> {
  const messages = { app: { name: "تطبيق" }, nav: { users: "المستخدمون" } };
  return Promise.resolve({ default: messages });
}

/** config.locale: one loader per test language code. */
function loadLocale(languageCode: string): Promise<LocaleModule> {
  if (languageCode === "en") {
    return loadEnglish();
  }
  if (languageCode === "fr") {
    return loadFrench();
  }
  if (languageCode === "ar") {
    return loadArabic();
  }
  return Promise.reject(new Error(`no locale for ${languageCode}`));
}
/** The languages of the config.supportLanguages signal (backend rows). */
export const testLanguages = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "ar", label: "العربية" },
];
/** The menu of the config.menuNavigation signal (backend rows). */
export const testMenu: MenuAccessType[] = [
  { id: "home", name: "nav.home", href: "/" },
  {
    id: "group",
    name: "nav.group",
    children: [
      { id: "users", name: "nav.users", description: "nav.usersText", href: "/group/users", icon: "Users" },
      { id: "secret", name: "nav.secret", href: "/group/secret", permissions: { read: false } },
    ],
  },
  { id: "settings", name: "nav.settings", href: "/settings", permissions: { read: true, delete: false } },
];
/** The menu as navigation items. */
export const testNavigation = toNavigation(testMenu);
export const testConfig: UiConfig = {
  appNameKey: "TEST",
  companyDetails: signal({ appName: "app.name" }),
  defaultLanguage: "en",
  supportLanguages: signal(testLanguages),
  locale: loadLocale,
  menuNavigation: signal(testMenu),
};
