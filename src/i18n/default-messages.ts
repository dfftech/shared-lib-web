// default-messages.ts
// English texts the package always knows. They are the LAST fallback,
// so the shell never shows raw keys even when an app forgets a text.
//
// - "ui.*" keys: texts of the shell (header, sidebar, switchers, tables ...)
// - dff-util ConstKeys (REQUIRED, INVALID_EMAIL, ...): English texts from dff-util ConstMessages
//
// Apps translate these keys in their own locale JSON files.

import { ConstMessages } from "dff-util";
import type { LocaleMessages } from "../interfaces/ui-config.ts";

export const DEFAULT_UI_MESSAGES: LocaleMessages = {
  ui: {
    language: "Language",
    theme: "Theme",
    light: "Light",
    dark: "Dark",
    openMenu: "Open menu",
    home: "Home",
    loading: "Loading...",
    close: "Close",
    noData: "No data found",
    selectOption: "Select an option",
    search: "Search",
    navigation: "Main navigation",
    permissionDenied: "Permission denied",
    permissionDeniedText: "You do not have access to this page. If you believe this is a mistake, contact your administrator.",
    expandMenu: "Expand menu",
    collapseMenu: "Collapse menu",
    account: "Account",
    logout: "Log out",
    userDetails: "User details",
    name: "Name",
    email: "Email",
    mobileNumber: "Mobile number",
    role: "Role",
    signOut: "Sign out",
    sessionExpired: "Your session has expired. Please sign in again.",
    confirm: "Confirm",
    cancel: "Cancel",
    translate: "Translate",
    pageNotFound: "Page not found",
    pageNotFoundText: "The page you are looking for does not exist, was removed or was renamed.",
    backToHome: "Back to home",
    goBack: "Go back",
    reloadPage: "Reload page",
    comingSoon: "Coming soon",
    comingSoonText: "We are working on this page. Please check back later.",
    all: "All",
    settings: "Settings",
    sidebar: "Sidebar",
    megaMenu: "Mega menu",
    navigationMode: "Navigation",
    layout: "Layout",
    appLayout: "App layout",
    asideLayout: "Aside layout",
    scrollToTop: "Scroll to top",
    branch: "Branch",
    openPreview: "Open preview",
    playVideo: "Play video",
    mediaError: "Could not load the file",
    uploadTitle: "Drag & drop your files here",
    uploadSubtitle: "Supports {{types}} files.",
    uploadLimit: "Max file size: {{max}}",
    uploadLimitTotal: "Max {{max}} per file · up to {{total}} total",
    browseFiles: "Browse files",
    selectedFiles: "Selected files: {{count}}",
    removeFile: "Remove file",
    uploadTypeError: "\"{{name}}\" is not an allowed file type. Please upload {{types}}.",
    uploadSizeError: "\"{{name}}\" ({{size}}) is larger than the allowed {{max}}.",
    uploadTotalError: "Total size {{size}} is larger than the allowed {{max}}.",
    otpTitle: "Verification code",
    otpText: "Please enter the OTP sent to your registered id to verify your identity.",
    otpCode: "OTP",
    otpNoCode: "Didn't receive the code?",
    otpResend: "Resend code",
    otpResendIn: "Resend in {{time}}",
    otpVerify: "Verify",
    otpSent: "The code was sent.",
    otpSendFailed: "Could not send the code. Please try again.",
    otpVerified: "Verified.",
    otpInvalid: "The code is not valid. Please try again.",
    otpSessionMissing: "Please send a new code first.",
  },
};

/** dff-util validation and status messages, for example REQUIRED -> "this filed is required". */
export const DEFAULT_CONST_MESSAGES: LocaleMessages = ConstMessages;
