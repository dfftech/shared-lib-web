// company-signal.ts — the required config.companyDetails for tests that do not care about the brand:
// the reply arrived and sets nothing (the app label is appNameKey, no logo).
import { signal } from "@preact/signals-react";
export const emptyCompanyDetails = signal<unknown>({});
