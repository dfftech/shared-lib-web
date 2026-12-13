// skeleton-head.tsx
// Placeholder for a HeadLayout bar: a title on the start side and two buttons on the end side.
// Same box as HeadLayout (min-h-16, full width over the page padding by default), so the page does not jump when it loads.
//
//   <SkeletonHead />                      // like <HeadLayout />
//   <SkeletonHead isFullWidth={false} />  // like <HeadLayout isFullWidth={false} />

import { joinClassNames } from "../types/class-names.ts";
import { HEAD_CARD_CLASS, HEAD_FULL_WIDTH_CLASS } from "../layouts/layout-constants.ts";

export interface SkeletonHeadProps {
  /** Stretches over the page padding of <main>, like HeadLayout. Default true; false gives the card shape. */
  isFullWidth?: boolean;
}

export function SkeletonHead(props: SkeletonHeadProps) {
  const isFullWidth = props.isFullWidth ?? true;
  const shapeClass = isFullWidth ? HEAD_FULL_WIDTH_CLASS : HEAD_CARD_CLASS;
  const classList = ["flex min-h-16 items-center justify-between gap-2 bg-base-100", shapeClass];
  const className = joinClassNames(classList);

  return (
    <div className={className} aria-hidden="true" data-skeleton-head>
      <div className="skeleton h-6 w-48 max-w-[50%]" />
      <div className="flex shrink-0 items-center gap-2">
        <div className="skeleton h-8 w-20" />
        <div className="skeleton h-8 w-20" />
      </div>
    </div>
  );
}
