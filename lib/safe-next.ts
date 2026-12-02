// FR-AUTH-06: after sign-in the user goes back to the page they came from. Only same-site paths are
// allowed, so a crafted ?next= cannot send them to another site (open redirect).

export function safeNext(next: string | null | undefined, fallback = "/"): string {
  // Control characters too: browsers drop tabs/newlines, so "/\t/evil.test" becomes "//evil.test".
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(next)
  ) {
    return fallback;
  }
  // Never loop back into the auth screens.
  if (next.startsWith("/masuk") || next.startsWith("/auth/")) return fallback;
  return next;
}

/** "/masuk?next=…" for a page that needs a signed-in user. */
export function signInHref(next: string, mode?: "daftar" | "peran"): string {
  const qs = new URLSearchParams({ ...(mode && { mode }), next: safeNext(next) });
  return `/masuk?${qs}`;
}
