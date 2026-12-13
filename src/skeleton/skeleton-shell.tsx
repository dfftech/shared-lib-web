// skeleton-shell.tsx
// Placeholder for the whole signed-in shell: sidebar (brand + menu rows), top bar and a page. Shown while the app starts.

import { SkeletonMenu } from "./skeleton-menu.tsx";
import { SkeletonPage } from "./skeleton-page.tsx";

export function SkeletonShell() {
  return (
    <div className="flex h-screen bg-base-200" aria-hidden="true">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-base-300 bg-base-100 lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-base-300 px-4">
          <div className="skeleton size-8 shrink-0" />
          <div className="skeleton h-4 w-24" />
        </div>
        <div className="flex-1">
          <SkeletonMenu />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center justify-end border-b border-base-300 bg-base-100 px-4">
          <div className="skeleton size-6 shrink-0" />
        </div>
        <div className="flex-1 overflow-auto p-4 lg:p-6">
          <SkeletonPage />
        </div>
      </div>
    </div>
  );
}
