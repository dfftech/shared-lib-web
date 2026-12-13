// skeleton-page.tsx
// Placeholder for a whole page: a HeadLayout bar (title + buttons) and a table card. Default page fallback of
// AppLayout and AsideLayout. The bar is full width, so render it inside the page padding of <main> (p-4 lg:p-6).

import { SkeletonHead } from "./skeleton-head.tsx";
import { SkeletonTable } from "./skeleton-table.tsx";

export function SkeletonPage() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <SkeletonHead />
      <div className="rounded-box bg-base-100 shadow-sm">
        <SkeletonTable />
      </div>
    </div>
  );
}
