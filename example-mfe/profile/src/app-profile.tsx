// app-profile.tsx — root component of the profile MFE: provider (MfePage) + Suspense. No access check here: an MFE has
// no menu, so it can not know the permissions; the shell mounts it only when the user may read its page (shell mfe.ts).
import { SkeletonForm } from "shared-lib-web";
import { Suspense } from "react";
import type { MfeProps } from "./mfe-lifecycles.ts";
import { MfePage } from "./mfe-page.tsx";
import { ProfilePage } from "./modules/profile/profile.page.tsx";

export function ProfileMfe(props: MfeProps) {
  const isInShell = Boolean(props.singleSpa);
  const pageFallback = <SkeletonForm />;
  return (
    <MfePage isInShell={isInShell}>
      <Suspense fallback={pageFallback}>
        <ProfilePage />
      </Suspense>
    </MfePage>
  );
}
