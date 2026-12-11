// skeleton-auth-form.tsx
// Placeholder for the sign-in screen: the hero on the left, the form card on the right.
import type { ReactElement } from "react";
export interface SkeletonAuthFormProps {
  /** Number of fields. Default 2 (email + password). */
  fields?: number;
}
const CHIP_WIDTHS = ["w-32", "w-36", "w-36"];
function buildChips(): ReactElement[] {
  const chips: ReactElement[] = [];
  for (const width of CHIP_WIDTHS) {
    const chip = <div key={width + chips.length} className={`skeleton h-7 ${width}`} />;
    chips.push(chip);
  }
  return chips;
}
function SkeletonHero() {
  const chips = buildChips();
  return (
    <section className="flex w-full max-w-md flex-col items-center gap-4 text-center">
      <div className="flex items-center gap-3">
        <div className="skeleton h-10 w-28" />
        <div className="skeleton size-10" />
      </div>
      <div className="skeleton mt-2 h-7 w-72 max-w-full" />
      <div className="skeleton h-7 w-48 max-w-full" />
      <div className="skeleton h-3 w-64 max-w-full" />
      <div className="mt-2 flex flex-wrap justify-center gap-2">{chips}</div>
    </section>
  );
}
function buildFields(fieldCount: number): ReactElement[] {
  const fieldRows: ReactElement[] = [];
  for (let fieldIndex = 0; fieldIndex < fieldCount; fieldIndex += 1) {
    const fieldRow = (
      <div key={fieldIndex} className="flex flex-col gap-2">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-12 w-full" />
      </div>
    );
    fieldRows.push(fieldRow);
  }
  return fieldRows;
}
function SkeletonCard(props: SkeletonAuthFormProps) {
  const { fields = 2 } = props;
  const fieldRows = buildFields(fields);
  return (
    <div className="flex w-full max-w-md flex-col gap-5 rounded-box border border-base-300 bg-base-100 p-6 shadow-2xl">
      <div className="skeleton mx-auto h-7 w-28" />
      {fieldRows}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="skeleton size-5" />
          <div className="skeleton h-3 w-20" />
        </div>
        <div className="skeleton h-3 w-28" />
      </div>
      <div className="skeleton h-10 w-full" />
    </div>
  );
}
export function SkeletonAuthForm(props: SkeletonAuthFormProps) {
  const { fields = 2 } = props;
  return (
    <div className="relative flex min-h-screen flex-col bg-base-200" aria-hidden="true">
      <div className="skeleton absolute right-4 top-4 size-8" />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-4 lg:flex-row lg:gap-10 lg:px-10">
        <div className="flex w-full justify-center lg:w-[70%]">
          <SkeletonHero />
        </div>
        <div className="flex w-full justify-center lg:w-[30%]">
          <SkeletonCard fields={fields} />
        </div>
      </div>
    </div>
  );
}
