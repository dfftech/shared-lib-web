// app.tsx
// Basic example: ONE language (en-US) and NO branches. The whole app is one component (no router):
//   - signed out: the login page
//   - signed in:  AppLayout, and inside it the component for the current page (?page=profiles -> "/profiles")

import { useSignals } from "@preact/signals-react/runtime";
import { ComingSoon, isDesktopSidebarSignal, layoutChoiceSignal, navigationLoadingSignal, PageNotFound, PermissionDenied, screenAccessSignal, SkeletonAuthForm, SkeletonPage, useCurrentPage } from "shared-lib-web";
import { AppLayout, AsideLayout, AuthLayout } from "shared-lib-web/layout";
import { Fragment, Suspense, type ReactElement } from "react";
import { HeaderUser } from "./modules/auth/login/components/header-user.tsx";
import { isLoggedIn } from "./modules/auth/login/hooks/service.ts";
import { LoginPage } from "./modules/auth/login/login.page.tsx";
import { DashboardPage } from "./modules/dashboard/dashboard.page.tsx";
import { UserPage } from "./modules/profiles/users/user.page.tsx";
import { SettingsPage } from "./modules/settings/settings.page.tsx";
import { DataViewPage } from "./modules/showcase/data-view/data-view.page.tsx";

const headerEnd = <HeaderUser />;
const sidebarUser = <HeaderUser isInSidebar />;
const pageFallback = <SkeletonPage />;
const loginFallback = <SkeletonAuthForm />;
const comingSoon = <ComingSoon />;
const notFound = <PageNotFound />;
const permissionDenied = <PermissionDenied />;

/** The component for each page value. The keys are the hrefs of the backend menu (util /authorization/<persona>?roles=<roles>). */
const PAGE_ELEMENTS: Record<string, ReactElement> = {
  "/": <DashboardPage />,
  "/dashboard": <DashboardPage />,
  "/products": comingSoon,
  "/stores": comingSoon,
  "/profiles": <UserPage />,
  "/store-management": comingSoon,
  "/role-assignor": comingSoon,
  "/menu-management": comingSoon,
  "/menu-access": comingSoon,
  "/app-settings": <SettingsPage />,
  "/components/data-view": <DataViewPage />,
};

/** The component for a page value, or "page not found". */
function readPageElement(page: string): ReactElement {
  return PAGE_ELEMENTS[page] ?? notFound;
}

/**
 * What the current page shows: a skeleton while the menu loads (its permissions are not known yet, and without a menu
 * every page is allowed), PermissionDenied when the page's menu item has permissions.read false, else the page.
 */
function readAllowedPage(pageElement: ReactElement): ReactElement {
  if (navigationLoadingSignal.value) {
    return pageFallback;
  }
  return screenAccessSignal.value.read ? pageElement : permissionDenied;
}

export function App() {
  useSignals();
  const page = useCurrentPage();
  if (!isLoggedIn.value) {
    return (
      <AuthLayout>
        <Suspense fallback={loginFallback}>
          <LoginPage />
        </Suspense>
      </AuthLayout>
    );
  }
  const pageElement = readPageElement(page);
  const allowedPage = readAllowedPage(pageElement);
  // The page area, built once for both layouts. No Suspense here: AppLayout and AsideLayout already wrap it in
  // Suspense (fallback SkeletonPage). key={page}: a new page starts with fresh state.
  const content = <Fragment key={page}>{allowedPage}</Fragment>;
  if (layoutChoiceSignal.value === "aside") {
    return (
      <AsideLayout sidebarUser={sidebarUser} showSettings>
        {content}
      </AsideLayout>
    );
  }
  // On desktop in "sidebar" mode the user sits at the bottom of the side menu, so the header copy is hidden there.
  const headerUserClassName = isDesktopSidebarSignal.value ? "lg:hidden" : undefined;
  const appHeaderEnd = <div className={headerUserClassName}>{headerEnd}</div>;
  return (
    <AppLayout headerEnd={appHeaderEnd} sidebarUser={sidebarUser}>
      {content}
    </AppLayout>
  );
}
