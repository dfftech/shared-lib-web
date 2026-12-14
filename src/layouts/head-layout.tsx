// head-layout.tsx
// Sticky page header: one-line title on the start side, action buttons (Submit, Cancel, ...) on the end side.
// It stays fixed at the top of the scroll area while the page scrolls. With AppLayout (and so in a shell / mfe) the app
// header sits above the scroll container <main>, so the bar sticks at top-0; an offset there would leave a 4rem gap.
// Its bar is h-16 (4rem), the same height as the logo box of the Sidebar and the app Header, so the borders line up.
//
//   <HeadLayout
//     title={t("user.editTitle")}
//     actions={<>
//       <TypeButton action="ghost" icon="X" label={t("user.cancel")} onPress={handleUserCancel} />
//       <TypeButton type="submit" form="user-form" icon="Save" label={t("user.save")} />
//     </>}
//   />
//   <form id="user-form" onSubmit={onSubmit}>...</form>
//
// A submit button in the header sits outside the <form>, so give the form an id and pass it as `form` to TypeButton.

import type { ReactNode } from 'react';
import { readCurrentColors } from "../theme/theme-colors.ts";
import { joinClassNames } from "../types/class-names.ts";
import { HEAD_CARD_CLASS, HEAD_FULL_WIDTH_CLASS } from "./layout-constants.ts";

export interface HeadLayoutProps {
  /** Page title (already translated), shown on the start side. */
  title: ReactNode;
  /** Buttons on the end side, for example Cancel and Submit. */
  actions?: ReactNode;
  /** Optional extra row under the title and actions (filters, tabs, ...). */
  children?: ReactNode;
  /** Adds a 4rem top offset only when the app header is INSIDE the same scroll container (header sticky above the page). Default false. */
  isBelowHeader?: boolean;
  /** Stretches over the page padding of <main> (p-4 lg:p-6) so the bar touches both edges. Default true. */
  isFullWidth?: boolean;
  className?: string;
}

export function HeadLayout(props: HeadLayoutProps) {
  const { title, actions, children, isFullWidth = true, className } = props;
  const isBelowHeader = props.isBelowHeader ?? false;
  const topClass = isBelowHeader ? 'top-16' : 'top-0';
  const shapeClass = isFullWidth ? HEAD_FULL_WIDTH_CLASS : HEAD_CARD_CLASS;
  // min-h-16 on the box (border included) = the 4rem logo box, so both bottom borders sit on one line.
  const classList = [
    'sticky z-20 flex min-h-16 flex-col justify-center bg-base-100/95 backdrop-blur',
    topClass,
    shapeClass,
    className,
  ];
  const headerClassName = joinClassNames(classList);
  const actionsElement = actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null;
  const titleClassName = `min-w-0 flex-1 truncate text-xl font-bold ${readCurrentColors().heading}`;
  const extraElement = children ? <div className="pb-3">{children}</div> : null;

  return (
    <header className={headerClassName} data-head-layout>
      <div className="flex flex-wrap items-center justify-between gap-2 py-2">
        <h1 className={titleClassName}>{title}</h1>
        {actionsElement}
      </div>
      {extraElement}
    </header>
  );
}
