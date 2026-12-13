import { getSession } from "@/lib/auth";
import { ID_TOKEN_COOKIE } from "@/lib/authCookie";

/**
 * Signs the browser's API calls in. Every /api route checks the caller's Cognito ID token (see
 * src/proxy.ts), so this:
 *
 * - adds `Authorization: Bearer <id token>` to every fetch to our own /api, without changing the
 *   hundreds of places that call fetch;
 * - keeps the token in a cookie as well, for pages rendered on the server (they forward it, see
 *   src/lib/serverAuth.ts);
 * - refreshes the token before it expires (Cognito's getSession uses the refresh token), and if a
 *   call is still turned away by the sign-in check, refreshes once and retries it.
 */

let cached: { token: string; expiresAt: number } | null = null;
let pending: Promise<string | null> | null = null;

/** When a JWT expires (ms since epoch), or 0 if it can't be read. */
function expiresAt(token: string): number {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return Number(JSON.parse(atob(part)).exp) * 1000 || 0;
  } catch {
    return 0;
  }
}

function writeCookie(token: string | null, until = 0) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  const maxAge = token ? Math.max(0, Math.floor((until - Date.now()) / 1000)) : 0;
  document.cookie = `${ID_TOKEN_COOKIE}=${token ?? ""}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/** The signed-in user's ID token, refreshed when it's about to expire; null when signed out. */
export function currentIdToken(): Promise<string | null> {
  if (cached && cached.expiresAt - Date.now() > 60_000) return Promise.resolve(cached.token);
  pending ??= getSession()
    .then((session) => {
      const token: string | null = session?.idToken ?? null;
      cached = token ? { token, expiresAt: expiresAt(token) } : null;
      writeCookie(token, cached?.expiresAt);
      return token;
    })
    .catch(() => null)
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Forgets the token (on sign-out). */
export function clearIdToken() {
  cached = null;
  writeCookie(null);
}

let installed = false;

export function installApiAuth() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const originalFetch = window.fetch.bind(window);
  const apiOrigins = new Set([location.origin]);
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    try {
      apiOrigins.add(new URL(process.env.NEXT_PUBLIC_BASE_URL, location.href).origin);
    } catch {
      // not a valid URL: only same-origin calls are signed
    }
  }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    let url: URL;
    try {
      url = new URL(isRequest ? (input as Request).url : String(input), location.href);
    } catch {
      return originalFetch(input, init);
    }
    if (!apiOrigins.has(url.origin) || !url.pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }

    const send = async () => {
      const token = await currentIdToken();
      const headers = new Headers(init?.headers ?? (isRequest ? (input as Request).headers : undefined));
      if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
      return originalFetch(input, { ...init, headers });
    };

    const response = await send();
    // Turned away by the sign-in check (not by the route itself): refresh the token and retry once.
    // A Request object's body can only be read once, so those aren't retried.
    if (response.status === 401 && response.headers.get("x-auth-required") && !isRequest) {
      cached = null;
      return send();
    }
    return response;
  };

  // Keep the cookie fresh for server-rendered pages: on load, every few minutes, and when the tab
  // comes back into view.
  void currentIdToken();
  window.setInterval(() => void currentIdToken(), 4 * 60_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void currentIdToken();
  });
}
