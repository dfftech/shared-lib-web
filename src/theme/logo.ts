// logo.ts
// Picks the logo for the current theme. The logo comes from the company details (config.companyDetails / setCompanyDetails).

import type { CompanyDetails } from "../interfaces/ui-config.ts";

/** The company logo for the theme: logoDarkUrl on dark themes (when set), else logoUrl. */
function readCompanyLogoUrl(details: CompanyDetails | null | undefined, isDarkTheme: boolean): string | undefined {
  if (isDarkTheme && details?.logoDarkUrl) {
    return details.logoDarkUrl;
  }
  return details?.logoUrl;
}

/** The logo URL: dark themes use company logoDarkUrl, else logoUrl; light themes use logoUrl. undefined = no logo. */
export function readLogoUrl(isDarkTheme: boolean, details?: CompanyDetails | null): string | undefined {
  return readCompanyLogoUrl(details, isDarkTheme);
}
