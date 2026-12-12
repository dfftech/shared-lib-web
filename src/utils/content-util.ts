// content-util.ts
// Reads the content out of a content-load reply. The server already narrows the reply to the query
// (sor /content-load?query=locales.en-US -> { status, data: { ui: {...}, stores: {...} } }), so only the
// "data" wrapper has to come off:
//
//   unwrapData({ status: 200, data: {...} })  -> {...}
//   unwrapData({...})                         -> {...}   (no wrapper: the object itself)

/** true for a plain object (not null, not a list). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  const isObject = typeof value === "object" && value !== null;
  return isObject && !Array.isArray(value);
}

/**
 * The reply without its "data" wrapper (when it has one): { status, data: {...} } -> {...}; anything else stays.
 * Use it for the texts of one language and for the theme JSON of the company theme.
 */
export function unwrapData(reply: unknown): unknown {
  if (!isPlainObject(reply)) {
    return reply;
  }
  const hasData = "data" in reply;
  return hasData ? reply.data : reply;
}
