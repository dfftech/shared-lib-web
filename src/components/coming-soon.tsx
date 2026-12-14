// coming-soon.tsx
// Placeholder page for screens that are not built yet: a picture, by default the built-in "Under construction /
// Coming soon / Stay tuned!" one. That one is embedded as base64 (coming-soon-image.ts), so it works in any app or MFE
// without an asset file.
//
//   { path: "/reports", element: <ComingSoon /> }                        the built-in picture
//   <ComingSoon imageUrl="/images/reports-soon.png" />                    your own picture (file, http or data URL)
//   <ComingSoon titleKey="nav.reports" imageClassName="w-full max-w-md" />

import { useUi } from "../context/use-ui.ts";
import { COMING_SOON_IMAGE } from "./coming-soon-image.ts";

/** Default size of the picture: the full width, at most 36rem. */
export const COMING_SOON_IMAGE_CLASS = "w-full max-w-xl";

export interface ComingSoonProps {
  /** URL of the picture (a file path, http URL or data URL). Not given or "": the built-in COMING_SOON_IMAGE. */
  imageUrl?: string;
  /** Translation key (or text) of the picture's alt text. Default "ui.comingSoon". */
  titleKey?: string;
  /** Classes of the picture (its size). Default COMING_SOON_IMAGE_CLASS. */
  imageClassName?: string;
}

/** The coming soon picture, centered on the page: props.imageUrl, else the built-in one. */
export function ComingSoon(props: ComingSoonProps) {
  const { imageUrl, titleKey = "ui.comingSoon", imageClassName = COMING_SOON_IMAGE_CLASS } = props;
  const { t } = useUi();
  const titleText = t(titleKey);
  const imageSrc = imageUrl || COMING_SOON_IMAGE;

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6" data-coming-soon>
      <img src={imageSrc} alt={titleText} className={imageClassName} />
    </div>
  );
}
