// layout-constants.ts
// Ids and classes shared by the layout parts.

/** id of the DaisyUI drawer checkbox. The header menu button and the overlay point to it. */
export const DRAWER_ID = "ui-shell-drawer";

/** HeadLayout bar over the page padding of <main> (p-4 lg:p-6): touches both edges, border at the bottom. SkeletonHead uses it too. */
export const HEAD_FULL_WIDTH_CLASS = "-mx-4 -mt-4 border-b border-base-300 px-4 lg:-mx-6 lg:-mt-6 lg:px-6";

/** HeadLayout bar as a card inside the page padding. SkeletonHead uses it too. */
export const HEAD_CARD_CLASS = "rounded-box px-4 shadow-sm";
