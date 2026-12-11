// app-http.ts
// The one HTTP client of an app. Wraps dff-util Http with the token, session id, branch, extra headers
// and the top progress bar. Reads the http* settings from the saved config (no signals).
//
//   // config.ts
//   http: { baseUrl: "https://api.example.com/api", logoutUrl: "/login", loadUrl: "https://api.example.com/api/app-sor/load" }
//
//   Every request sends: Content-Type, Authorization: Bearer <TOKEN>, x-session-id (per tab, AppStorage ACTIVE_SESSION_ID),
//   x-branch-id (AppStorage BRANCH_ID, set with setBranch(id); "" when no branch), http.headers, setHeader() values.
//   Cookies (an auth token in a cookie) go with every request: config.http.credentials, default "include"
//   (set as dff-util Http.CREDENTIALS); only CloudUpload (signed bucket URL) sends none.
//
//   Base URL: window.env.REACT_APP_<APPNAMEKEY>_API_BASE_URL (AppStorage.envData("API_BASE_URL")) wins over
//   config.http.baseUrl, so one build can run against several backends.
//
//   Service URLs (MsUrl) are NOT part of AppHttp: each project keeps them in its own config.ts.
//
//   Every method takes a full URL or a path: a URL that starts with http:// or https:// is used as it is,
//   anything else is appended to the base URL ("/profile/search" -> "<baseUrl>/profile/search").
//
//   // hooks/service-http.ts
//   const listUrl = `${MsUrl.main}/profile/search`;
//   const response = await AppHttp.Get(listUrl, params);
//   const saved = await AppHttp.Post(saveUrl, body);
//   AppHttp.setHeader("x-custom", value);
//
//   // JWT regenerate: set http.regenerateUrl. Before every request: JwtValid(token) false -> GET regenerateUrl once
//   // (shared page-wide in readSharedGetCache) -> new token ({ token } or { data: { token } }) saved in sessionStorage;
//   // an error or no token -> endSession() (log out, goes to http.logoutUrl).
//   http: { baseUrl, logoutUrl: "/login", regenerateUrl: `${MsUrl.utils}/jwt-regenerate` }
//
//   // file upload to a signed URL
//   const signed = await AppHttp.Post(`${MsUrl.utils}/s3/upload-url`, { fileName: file.name });
//   const uploaded = await uploadToSignedUrl(file, signed.data.upload, signed.data.download);
//   // uploaded = { filename, mimetype, url }

import { Http, JwtValid, type FileType } from "dff-util";

export type {
  FileType,
  JsonValueType,
  KeyValueType,
  OptionType,
  OrderType,
  PubSubEventType,
  RequestBodyType,
  RequestByCodeType,
  RequestByIdType,
  RequestByNameType,
  RequestByTypeType,
  RequestParamType,
  ResponseType,
  SearchType,
  SessionInfo,
  SessionUser,
} from "dff-util";

export type PersonaType = "admin" | "staff" | "user";
export type RequestByKeyType = RequestQueryType & { key: string };
export type RequestQueryType = {
  id?: string;
  query?: string;
  active?: boolean;
  data?: string;
  filters?: string;
  key?: string;
  value?: string;
  label?: string;
  type?: string;
  code?: string;
  name?: string;
};
import type { UiConfig } from "../interfaces/ui-config.ts";
import { endSession, refreshSessionToken, setSignoutHandler } from "../state/auth-service.ts";
import { ShowProgress } from "../state/progress-service.ts";
import { readAppConfig } from "./app-config.ts";
import { AppStorage } from "./app-storage.ts";
import { setLeaveGuard } from "./leave-guard.ts";
import { readSessionId } from "./session-id.ts";
import { BRANCH_ID } from "./storage-keys.ts";
import { readEnvTokenExchange, readJwtToken } from "./token-reader.ts";

export type HttpParams = Record<string, string | number | boolean | null | undefined>;
export type HttpHeaders = Record<string, string>;

const CONFIG_MISSING = "shared-lib-web: config is missing. Render <SharedWebUiProvider config={config}> or call setAppConfig(config) first.";
const REGENERATE_URL_MISSING = "shared-lib-web: the token is not valid and config.http.regenerateUrl is empty.";
const BASE_URL_MISSING = "shared-lib-web: no API base URL. Set config.http.baseUrl or window.env.REACT_APP_<APPNAMEKEY>_API_BASE_URL.";

/** window.env name (without prefix) of the API base URL. */
export const API_BASE_URL_ENV = "API_BASE_URL";


const runtimeHeaders: HttpHeaders = {};

/** Returns the saved config or throws a clear error. */
function readSavedConfig(): UiConfig {
  const config = readAppConfig();
  if (!config) {
    throw new Error(CONFIG_MISSING);
  }
  return config;
}

/** true when the progress bar should show. */
function isProgressEnabled(): boolean {
  const config = readAppConfig();
  return config?.http?.showProgress ?? true;
}

/**
 * Requests shared by every copy of the library on the page (a shell and its microfrontends each bundle their own
 * copy): the key is global (Symbol.for), so the cache lives on window once for all copies.
 */
const SHARED_GET_KEY = Symbol.for("shared-lib-web:shared-get");

type SharedGetCache = Map<string, Promise<unknown>>;

/** The page-wide cache of GetShared (created by the first copy that needs it). */
function readSharedGetCache(): SharedGetCache {
  const holder = globalThis as unknown as Record<symbol, SharedGetCache | undefined>;
  let cache = holder[SHARED_GET_KEY];
  if (!cache) {
    cache = new Map();
    holder[SHARED_GET_KEY] = cache;
  }
  return cache;
}

/** Cache key of a request: the full URL + the params sorted by name. */
export function buildSharedGetKey(fullUrl: string, params: HttpParams): string {
  const names = Object.keys(params);
  names.sort();
  const parts: string[] = [];
  for (const name of names) {
    const value = params[name];
    parts.push(`${name}=${String(value)}`);
  }
  const paramText = parts.join("&");
  return `${fullUrl}?${paramText}`;
}

/** A failed shared request is removed, so the next call tries again. */
function forgetSharedGet(key: string): void {
  const cache = readSharedGetCache();
  cache.delete(key);
}

/** Empties the shared request cache (for example after the texts or themes changed on the server, or in tests). */
export function clearSharedGetCache(): void {
  const cache = readSharedGetCache();
  cache.clear();
}

/** "/api" -> "https://this-site/api". Absolute URLs stay as they are. A trailing "/" is removed. */
export function toAbsoluteUrl(url: string): string {
  const hasWindow = typeof window !== "undefined";
  const isAbsolute = /^https?:\/\//i.test(url);
  const fullUrl = isAbsolute || !hasWindow ? url : `${window.location.origin}${url}`;
  return fullUrl.replace(/\/+$/, "");
}

/** true for "http://..." and "https://..." (any case). */
export function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/** Joins a base URL and a path with exactly one "/" between them. */
export function joinUrl(baseUrl: string, path: string): string {
  const trimmedBase = baseUrl.replace(/\/+$/, "");
  const trimmedPath = path.replace(/^\/+/, "");
  return trimmedPath.length > 0 ? `${trimmedBase}/${trimmedPath}` : trimmedBase;
}

/** config.http.regenerateUrl, or "" when not set. */
export function readRegenerateUrl(): string {
  const config = readAppConfig();
  return config?.http?.regenerateUrl ?? "";
}

/**
 * GET http.regenerateUrl and return the new token from { token } or { data: { token } } (nothing is saved).
 * sendToken: the token to send as Authorization (default: the current one, readJwtToken).
 * Throws when regenerateUrl is empty or the reply has no token.
 */
export async function requestRegeneratedToken(sendToken?: string): Promise<string> {
  const regenerateUrl = readRegenerateUrl();
  if (regenerateUrl.length === 0) {
    throw new Error(REGENERATE_URL_MISSING);
  }
  const fullUrl = AppHttp.FullUrl(regenerateUrl);
  const headers = AppHttp.Headers();
  if (sendToken) {
    const plainToken = sendToken.replace(/^Bearer\s+/i, "");
    headers.Authorization = `Bearer ${plainToken}`;
  }
  const reply = (await Http.Get(fullUrl, {}, headers)) as { token?: string; data?: { token?: string } } | undefined;
  const token = reply?.token ?? reply?.data?.token;
  if (!token) {
    throw new Error("jwt-regenerate: no token");
  }
  return token;
}
/** GET http.regenerateUrl with the current token and save the new one (refreshSessionToken). */
export async function jwtRegenerateCall(): Promise<string> {
  const token = await requestRegeneratedToken();
  refreshSessionToken(token);
  return token;
}

/** The regenerate failed: log out (endSession goes to http.logoutUrl). */
function handleRegenerateError(): void {
  endSession();
}

/**
 * Runs the regenerate once: the running call is kept in readSharedGetCache under the config regenerateUrl,
 * so every request (shell and MFEs) waits for the same one.
 */
function regenerateOnce(regenerateUrl: string): Promise<unknown> {
  const cache = readSharedGetCache();
  const running = cache.get(regenerateUrl);
  if (running) {
    return running;
  }
  const request = jwtRegenerateCall();
  const handled = request.catch(handleRegenerateError);
  const forget = forgetSharedGet.bind(null, regenerateUrl);
  const regenerate = handled.finally(forget);
  cache.set(regenerateUrl, regenerate);
  return regenerate;
}

/**
 * Before a request: no token or JwtValid(token) -> nothing. Otherwise the token is regenerated (once);
 * an empty config.http.regenerateUrl throws only then (at the time of the call).
 */
export async function ensureFreshToken(): Promise<void> {
  // A window.env token is still being exchanged (exchangeEnvToken): wait, so the request gets the new token.
  const envTokenExchange = readEnvTokenExchange();
  if (envTokenExchange) {
    await envTokenExchange;
  }
  const token = readJwtToken();
  if (token.length === 0 || JwtValid(token)) {
    return;
  }
  const regenerateUrl = readRegenerateUrl();
  if (regenerateUrl.length === 0) {
    throw new Error(REGENERATE_URL_MISSING);
  }
  await regenerateOnce(regenerateUrl);
}

/** config.http.signoutUrl, or "" when not set. */
export function readSignoutUrl(): string {
  const config = readAppConfig();
  return config?.http?.signoutUrl ?? "";
}

/** The sign-out request failed: the local session is cleared anyway. */
function ignoreSignoutError(): void {
  return;
}

/**
 * POST config.http.signoutUrl with the token and cookies, so the server expires the HttpOnly token cookie.
 * keepalive: the request finishes even when endSession then leaves the page. Never throws (log out goes on).
 * Registered as the endSession sign-out handler below.
 */
export function sendSignoutRequest(): void {
  const signoutUrl = readSignoutUrl();
  const hasFetch = typeof fetch === "function";
  if (signoutUrl.length === 0 || !hasFetch) {
    return;
  }
  try {
    const fullUrl = AppHttp.FullUrl(signoutUrl);
    const headers = AppHttp.Headers();
    const credentials = readHttpCredentials();
    const request = fetch(fullUrl, { method: "POST", headers, credentials, keepalive: true, body: "{}" });
    request.catch(ignoreSignoutError);
  } catch {
    ignoreSignoutError();
  }
}

/** Cookie mode of every request (except CloudUpload): config.http.credentials, default "include". */
export function readHttpCredentials(): RequestCredentials {
  const config = readAppConfig();
  return config?.http?.credentials ?? "include";
}
/** Sets dff-util Http.CREDENTIALS from the config, so Http.Get / Post / Put / Delete / FileDownload use it. */
function applyHttpCredentials(): RequestCredentials {
  const credentials = readHttpCredentials();
  Http.CREDENTIALS = credentials;
  return credentials;
}
export class AppHttp {
  /**
   * API base URL: window.env REACT_APP_<APPNAMEKEY>_API_BASE_URL first, then config.http.baseUrl.
   * A relative base ("/api") becomes absolute ("https://this-site/api"). Also set as dff-util Http.API_BASE_URL,
   * so AppHttp.Get("/profile/search") works with a path only.
   */
  static BaseUrl(): string {
    const envBaseUrl = AppStorage.envData(API_BASE_URL_ENV);
    const savedConfig = readSavedConfig();
    const baseUrl = envBaseUrl ?? savedConfig.http?.baseUrl;
    if (!baseUrl) {
      throw new Error(BASE_URL_MISSING);
    }
    const absoluteBaseUrl = toAbsoluteUrl(baseUrl);
    Http.API_BASE_URL = absoluteBaseUrl;
    return absoluteBaseUrl;
  }

  /**
   * The URL a request goes to: a URL starting with http:// or https:// stays as it is,
   * anything else is appended to BaseUrl() ("/profile/search" or "profile/search" -> "<baseUrl>/profile/search").
   */
  static FullUrl(url: string): string {
    const isAbsolute = isHttpUrl(url);
    if (isAbsolute) {
      return url;
    }
    const baseUrl = AppHttp.BaseUrl();
    return joinUrl(baseUrl, url);
  }

  /** Adds (or with "" removes) a header sent with every request, for example the selected branch. */
  static setHeader(headerName: string, value: string): void {
    if (value.length === 0) {
      delete runtimeHeaders[headerName];
      return;
    }
    runtimeHeaders[headerName] = value;
  }

  /** JSON headers: content type, bearer token, session id, branch, config and runtime headers. */
  static Headers(): HttpHeaders {
    const rawHeaders = AppHttp.RawHeaders();
    return { "Content-Type": "application/json", ...rawHeaders };
  }

  /** Headers without Content-Type (for FormData uploads, the browser sets the boundary). */
  static RawHeaders(): HttpHeaders {
    // Every request builds its headers here first, so this is where the cookie mode is applied too.
    applyHttpCredentials();
    const savedConfig = readSavedConfig();
    const configHeaders = savedConfig.http?.headers ?? {};
    const headers: HttpHeaders = { ...configHeaders, ...runtimeHeaders };
    const token = readJwtToken();
    if (token.length > 0) {
      headers.Authorization = `Bearer ${token}`;
    }
    headers["x-session-id"] = readSessionId();
    headers["x-branch-id"] = AppStorage.getText(BRANCH_ID);
    return headers;
  }

  /** GET with query params. */
  static async Get<TResult = unknown>(url: string, params: HttpParams = {}, customHeaders: HttpHeaders = {}): Promise<TResult> {
    await ensureFreshToken();
    const baseHeaders = AppHttp.Headers();
    const headers = { ...baseHeaders, ...customHeaders };
    const fullUrl = AppHttp.FullUrl(url);
    const request = Http.Get(fullUrl, params, headers);
    return AppHttp.withProgress(request) as Promise<TResult>;
  }

  /**
   * GET once per page, shared by every copy of the library (shell + microfrontends): the same URL + params while a
   * request is running or after it answered gives the same promise — no second call. For data that is the same for
   * everyone on the page (languages, themes, texts, company details), not for user data. A failed request is not kept.
   *   const reply = await AppHttp.GetShared(`${MsUrl.sor}/load/LANG`, { active: true });
   */
  static GetShared<TResult = unknown>(url: string, params: HttpParams = {}): Promise<TResult> {
    const fullUrl = AppHttp.FullUrl(url);
    const key = buildSharedGetKey(fullUrl, params);
    const cache = readSharedGetCache();
    const cached = cache.get(key);
    if (cached) {
      return cached as Promise<TResult>;
    }
    const request = AppHttp.Get(url, params);
    cache.set(key, request);
    const forget = forgetSharedGet.bind(null, key);
    request.catch(forget);
    return request as Promise<TResult>;
  }

  /** POST a JSON body. */
  static async Post<TResult = unknown>(url: string, body: unknown, customHeaders: HttpHeaders = {}): Promise<TResult> {
    await ensureFreshToken();
    const baseHeaders = AppHttp.Headers();
    const headers = { ...baseHeaders, ...customHeaders };
    const fullUrl = AppHttp.FullUrl(url);
    const request = Http.Post(fullUrl, body, headers);
    return AppHttp.withProgress(request) as Promise<TResult>;
  }

  /** PUT a JSON body to url/id. */
  static async Put<TResult = unknown>(url: string, id: string, body: unknown): Promise<TResult> {
    await ensureFreshToken();
    const headers = AppHttp.Headers();
    const fullUrl = AppHttp.FullUrl(url);
    const itemUrl = `${fullUrl}/${id}`;
    const request = Http.Put(itemUrl, body, headers);
    return AppHttp.withProgress(request) as Promise<TResult>;
  }

  /** DELETE url/id. */
  static async Delete<TResult = unknown>(url: string, id: string, params: HttpParams = {}): Promise<TResult> {
    await ensureFreshToken();
    const headers = AppHttp.Headers();
    const fullUrl = AppHttp.FullUrl(url);
    const itemUrl = `${fullUrl}/${id}`;
    const request = Http.Delete(itemUrl, params, headers);
    return AppHttp.withProgress(request) as Promise<TResult>;
  }

  /** PATCH a JSON body (dff-util Http.Patch: same headers, cookie mode and error shape as Put). */
  static async Patch<TResult = unknown>(url: string, body: unknown): Promise<TResult> {
    await ensureFreshToken();
    const headers = AppHttp.Headers();
    const fullUrl = AppHttp.FullUrl(url);
    const patchBody = body ?? {};
    const request = Http.Patch(fullUrl, patchBody, headers);
    return AppHttp.withProgress(request) as Promise<TResult>;
  }

  /** Option lists from the backend loader: GET `${config.http.loadUrl}/${id}`. */
  static async Load<TResult = unknown>(id: string, params: HttpParams = {}): Promise<TResult> {
    const savedConfig = readSavedConfig();
    const loadUrl = savedConfig.http?.loadUrl ?? "/load";
    const fullLoadUrl = AppHttp.FullUrl(loadUrl);
    const itemUrl = `${fullLoadUrl}/${id}`;
    return AppHttp.Get<TResult>(itemUrl, params);
  }

  /** PUT a file to a signed upload URL (plain PUT, no extra headers, so bucket CORS accepts it). */
  static async CloudUpload(uploadUrl: string, file: File): Promise<Response> {
    const requestInit = { method: "PUT", body: file };
    const fullUrl = AppHttp.FullUrl(uploadUrl);
    const request = fetch(fullUrl, requestInit);
    const response = await AppHttp.withProgress(request);
    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status}`);
    }
    return response;
  }

  /** Same as CloudUpload (the name the apps used). */
  static async uploadFile(uploadUrl: string, file: File): Promise<Response> {
    return AppHttp.CloudUpload(uploadUrl, file);
  }

  /**
   * GET that returns the raw body as a Blob (images, video, audio, any binary file).
   * The URL rule of every method applies (a path gets the base URL), and the same headers are sent (token,
   * x-session-id, x-branch-id, http.headers, setHeader values; no Content-Type). No progress bar: pages often load
   * many media files at once.
   *   const blob = await AppHttp.Media(`${MsUrl.utils}/files/${id}`);
   *   const objectUrl = URL.createObjectURL(blob);   // <img src={objectUrl}>; URL.revokeObjectURL(objectUrl) later
   */
  static async Media(url: string, params?: HttpParams): Promise<Blob> {
    await ensureFreshToken();
    const fullUrl = AppHttp.FullUrl(url);
    const headers = AppHttp.RawHeaders();
    return Http.FileDownload(fullUrl, params, headers);
  }

  /** Downloads a file and saves it in the browser. */
  static async DownloadFile(url: string, params: HttpParams = {}, fileName?: string): Promise<void> {
    await ensureFreshToken();
    const headers = AppHttp.RawHeaders();
    const fullUrl = AppHttp.FullUrl(url);
    const request = Http.FileDownload(fullUrl, params, headers);
    const blob = await AppHttp.withProgress(request);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    const urlParts = url.split("/");
    const lastPart = urlParts[urlParts.length - 1];
    link.href = downloadUrl;
    link.download = fileName ?? lastPart ?? "download";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  }

  /** Shows the progress bar while the request runs. */
  static async withProgress<TResult>(request: Promise<TResult>): Promise<TResult> {
    const showProgress = isProgressEnabled();
    if (showProgress) {
      ShowProgress(true);
    }
    try {
      const result = await request;
      return result;
    } finally {
      if (showProgress) {
        ShowProgress(false);
      }
    }
  }
}

/**
 * PUTs the file to a signed (pre-signed S3 / GCS) uploadUrl and returns a dff-util FileType with its download URL.
 * The browser warns before closing the page while the upload runs.
 */
export async function uploadToSignedUrl(file: File, uploadUrl: string, downloadUrl: string): Promise<FileType> {
  setLeaveGuard(true);
  try {
    await AppHttp.CloudUpload(uploadUrl, file);
  } finally {
    setLeaveGuard(false);
  }
  return { filename: file.name, mimetype: file.type, url: downloadUrl };
}

// endSession POSTs config.http.signoutUrl first (the HttpOnly token cookie can only be expired by the server).
setSignoutHandler(sendSignoutRequest);
