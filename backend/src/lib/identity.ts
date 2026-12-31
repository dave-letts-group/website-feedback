/** What LettsAuth says about a person. Kept free of imports so it can be tested alone. */
export interface VerifiedIdentity {
  sub: string;
  email: string;
  name: string | null;
}

/**
 * Accounts and invites are matched by email, so only an address LettsAuth has
 * verified counts. Anything else could hand one person another's account.
 */
export function verifiedIdentity(profile: unknown): VerifiedIdentity | null {
  if (!profile || typeof profile !== "object") return null;
  const { sub, email, email_verified, name } = profile as Record<string, unknown>;
  if (email_verified !== true) return null;
  if (typeof sub !== "string" || !sub) return null;
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+$/.test(email.trim())) {
    return null;
  }
  return {
    sub,
    email: email.trim().toLowerCase(),
    name: typeof name === "string" && name.trim() ? name.trim() : null,
  };
}

/** A page on this site to return to after sign-in, or "" when it is anything else. */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || value.length > 1500) return "";
  if (!/^\/(admin|connect)(\/|\?|$)/.test(value)) return "";
  // Backslashes and control characters are read as slashes or dropped by browsers.
  if (/[\\\u0000-\u0020\u007f]/.test(value)) return "";
  const url = new URL(value, "https://site.invalid");
  if (url.origin !== "https://site.invalid") return "";
  if (!/^\/(admin|connect)(\/|$)/.test(url.pathname)) return "";
  if (url.pathname.startsWith("/admin/login")) return "";
  return url.pathname + url.search;
}
