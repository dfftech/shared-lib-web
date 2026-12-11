// top-menu.tsx — view only: the own header menu (quick links). Hidden on small screens, where the sidebar drawer
// has the menu.
import { PageLink, useUi } from "shared-lib-web";
import type { ReactElement } from "react";
import { buildTopMenuItems, type TopMenuItemType } from "./top-menu.ts";
function buildLinkElements(items: TopMenuItemType[]): ReactElement[] {
  const elements: ReactElement[] = [];
  for (const item of items) {
    elements.push(
      <li key={item.page}>
        <PageLink page={item.page} activeClassName="menu-active">
          {item.text}
        </PageLink>
      </li>,
    );
  }
  return elements;
}
export function TopMenu() {
  const { t } = useUi();
  const items = buildTopMenuItems(t);
  const linkElements = buildLinkElements(items);
  return (
    <nav aria-label="Top menu" className="hidden lg:block">
      <ul className="menu menu-horizontal gap-1 px-0">{linkElements}</ul>
    </nav>
  );
}
