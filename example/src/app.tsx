// app.tsx
// The whole example in ONE component. There is no router:
//   - signed out: the login page
//   - signed in:  the shell, and inside it the component for the current page
//
// The layout is optional: AppLayout (single, ready-made) or layout/main-layout.tsx (MainLayout, built from parts).
// The current page is the ?page query parameter (a menu href without the leading slash, for example ?page=profiles -> "/profiles").
// A menu click only changes ?page (no redirect, no reload); this component then shows another component.

import {
  ComingSoon,
  isDesktopSidebarSignal,
  navigationLoadingSignal,
  PageNotFound,
  PermissionDenied,
  screenAccessSignal,
  SkeletonAuthForm,
  SkeletonPage,
  useCurrentPage,
} from "shared-lib-web";
import { useSignals } from "@preact/signals-react/runtime";
import { AppLayout, AsideLayout, AuthLayout } from "shared-lib-web/layout";
import { Fragment, Suspense, type ReactElement } from "react";
import { layoutChoiceSignal } from "./layout/layout-choice.ts";
import { MainLayout } from "./layout/main-layout.tsx";
import { readIsTopMenuShown, TOP_MENU_POSITION } from "./layout/top-menu.ts";
import { TopMenu } from "./layout/top-menu.tsx";
import { HeaderUser } from "./modules/auth/login/components/header-user.tsx";
import { isLoggedIn } from "./modules/auth/login/hooks/service.ts";
import { LoginPage } from "./modules/auth/login/login.page.tsx";
import { DashboardPage } from "./modules/dashboard/dashboard.page.tsx";
import { UserPage } from "./modules/profiles/users/user.page.tsx";
import { SettingsPage } from "./modules/settings/settings.page.tsx";
import { FeedbackPage } from "./modules/showcase/feedback/feedback.page.tsx";
import { FormsPage } from "./modules/showcase/forms/forms.page.tsx";
import { OverlaysPage } from "./modules/showcase/overlays/overlays.page.tsx";
import { DataViewPage } from "./modules/showcase/data-view/data-view.page.tsx";

const headerEnd = <HeaderUser />;
const topMenu = <TopMenu />;
const sidebarUser = <HeaderUser isInSidebar />;
const pageFallback = <SkeletonPage />;
const loginFallback = <SkeletonAuthForm />;
const comingSoon = <ComingSoon />;
const notFound = <PageNotFound />;
const permissionDenied = <PermissionDenied />;

/** The component for each page value. The keys are the hrefs of the backend menu (nav/admin-nav.ts). */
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
  "/components/forms": <FormsPage />,
  "/components/overlays": <OverlaysPage />,
  "/components/feedback": <FeedbackPage />,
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
  // The own header menu (layout/top-menu.ts): not in "megamenu" mode, where it would replace the mega menu bar.
  const headerMenu = readIsTopMenuShown() ? topMenu : undefined;
  const content = (
    <Suspense fallback={pageFallback}>
      <Fragment key={page}>{allowedPage}</Fragment>
    </Suspense>
  );
  // The app shell is optional: the ready-made AppLayout, or a layout this project builds from single parts.
  if (layoutChoiceSignal.value === "main") {
    return (
      <MainLayout headerEnd={headerEnd} headerMenu={headerMenu}>
        {content}
      </MainLayout>
    );
  }
  if (layoutChoiceSignal.value === "aside") {
    return <AsideLayout sidebarUser={sidebarUser}>{content}</AsideLayout>;
  }
  // On desktop in "sidebar" mode the user sits at the bottom of the side menu, so the header copy is hidden there.
  const headerUserClassName = isDesktopSidebarSignal.value ? "lg:hidden" : undefined;
  const appHeaderEnd = <div className={headerUserClassName}>{headerEnd}</div>;
  return (
    <AppLayout headerEnd={appHeaderEnd} headerMenu={headerMenu} headerMenuPosition={TOP_MENU_POSITION} sidebarUser={sidebarUser}>
      {content}
    </AppLayout>
  );
}
