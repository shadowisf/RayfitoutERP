import { cookies } from "next/headers";
import { ID_TOKEN_COOKIE } from "@/lib/authCookie";

/**
 * For pages rendered on the server that call our own /api: passes on the visitor's sign-in (the
 * ID token cookie the browser keeps, see src/lib/apiAuth.ts), since every /api route requires it.
 */
export async function apiAuthHeaders(): Promise<Record<string, string>> {
  const token = (await cookies()).get(ID_TOKEN_COOKIE)?.value;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** For API routes that call another of our API routes: passes on the caller's sign-in. */
export function forwardAuth(request: Request): Record<string, string> {
  const authorization = request.headers.get("authorization");
  if (authorization) return { Authorization: authorization };
  const cookie = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(`${ID_TOKEN_COOKIE}=`));
  return cookie ? { Authorization: `Bearer ${cookie.slice(ID_TOKEN_COOKIE.length + 1)}` } : {};
}
