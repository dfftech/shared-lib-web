// app-forms.tsx — root component of the forms MFE: provider (MfePage) + Suspense. No access check here: an MFE has no
// menu, so it can not know the permissions; the shell mounts it only when the user may read its page (shell mfe.ts).
import { SkeletonForm } from "shared-lib-web";
import { Suspense } from "react";
import type { MfeProps } from "./mfe-lifecycles.ts";
import { MfePage } from "./mfe-page.tsx";
import { FormsPage } from "./modules/forms/forms.page.tsx";

export function FormsMfe(props: MfeProps) {
  const isInShell = Boolean(props.singleSpa);
  const pageFallback = <SkeletonForm />;
  return (
    <MfePage isInShell={isInShell}>
      <Suspense fallback={pageFallback}>
        <FormsPage />
      </Suspense>
    </MfePage>
  );
}
