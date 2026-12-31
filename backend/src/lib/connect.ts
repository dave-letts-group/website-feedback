/**
 * The LettsOS handoff. LettsOS opens this service's connect page with an app's
 * details; the owner finishes here and goes back to LettsOS. The values only
 * fill in forms, and the way back comes from this server's settings alone.
 */
export interface Handoff {
  state: string;
  name: string;
  url: string;
  /** The thing already connected here, when the owner continues or updates. */
  ref: string;
}

type Params = Record<string, string | string[] | undefined>;

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

/** An exact https origin (or localhost over http), else "". */
export function siteOrigin(value: string): string {
  if (value.length > 200) return "";
  try {
    const url = new URL(value);
    const allowed =
      url.protocol === "https:" ||
      (url.protocol === "http:" && LOCAL.includes(url.hostname));
    if (!allowed || url.username || url.password) return "";
    return url.origin;
  } catch {
    return "";
  }
}

/** Null when the link has no usable one-time value, so it cannot be finished. */
export function readHandoff(params: Params): Handoff | null {
  const one = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : "";
  };
  if (!/^[A-Za-z0-9_-]{43}$/.test(one("state"))) return null;
  const ref = one("ref");
  return {
    state: one("state"),
    name: Array.from(one("name").trim()).slice(0, 80).join(""),
    url: siteOrigin(one("url")),
    ref: /^[A-Za-z0-9_-]{1,80}$/.test(ref) ? ref : "",
  };
}

export function handoffQuery(handoff: Handoff): string {
  const query = new URLSearchParams({
    name: handoff.name,
    url: handoff.url,
    state: handoff.state,
  });
  if (handoff.ref) query.set("ref", handoff.ref);
  return query.toString();
}

/** The way back to LettsOS, or null when this server has none configured. */
export function returnUrl(
  configured: string | undefined,
  service: string,
  result?: { state: string; ref: string; status: "ready" | "setup" },
): string | null {
  if (!configured) return null;
  const url = new URL(configured);
  if (!siteOrigin(url.origin)) return null;
  if (!result) return url.origin + url.pathname.replace(/\/connected$/, "/workspace");
  url.search = new URLSearchParams({ service, ...result }).toString();
  return url.toString();
}
