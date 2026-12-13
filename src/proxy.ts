import { NextResponse, type NextRequest } from "next/server";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { ID_TOKEN_COOKIE } from "@/lib/authCookie";

/**
 * Every /api route requires a signed-in user.
 *
 * The browser sends its Cognito ID token as `Authorization: Bearer <token>` (see
 * src/lib/apiAuth.ts) or, for requests it can't add headers to and for pages rendered on the
 * server, in the `rf_id_token` cookie. The token's signature, expiry, issuer (our user pool) and
 * audience (our app client) are checked here before any route runs.
 *
 * The verified user is passed on to routes as `x-auth-*` request headers (any such headers sent
 * by the client are removed first, so they can be trusted).
 */
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID!,
  clientId: process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID!,
  tokenUse: "id",
});

function unauthorized() {
  return NextResponse.json(
    { error: "Please sign in again." },
    // Tells the browser helper this came from the sign-in check, so it may refresh and retry.
    { status: 401, headers: { "x-auth-required": "1" } },
  );
}

/** Constant-time comparison, so the cron secret can't be guessed one character at a time. */
function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function proxy(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";

  // Vercel Cron calls these with `Authorization: Bearer $CRON_SECRET` (when CRON_SECRET is set).
  if (request.nextUrl.pathname.startsWith("/api/cron/")) {
    const secret = process.env.CRON_SECRET;
    if (secret && sameSecret(authorization, `Bearer ${secret}`)) return NextResponse.next();
    return unauthorized();
  }

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : request.cookies.get(ID_TOKEN_COOKIE)?.value;
  if (!token) return unauthorized();

  let payload: Awaited<ReturnType<typeof verifier.verify>>;
  try {
    payload = await verifier.verify(token);
  } catch {
    return unauthorized();
  }

  const headers = new Headers(request.headers);
  for (const name of [...headers.keys()]) {
    if (name.startsWith("x-auth-")) headers.delete(name);
  }
  headers.set("x-auth-sub", payload.sub);
  // Header values must be ASCII, so text claims are URI-encoded (decodeURIComponent to read).
  headers.set("x-auth-email", encodeURIComponent(String(payload.email ?? "")));
  headers.set("x-auth-name", encodeURIComponent(String(payload.name ?? "")));
  headers.set("x-auth-role", encodeURIComponent(String(payload["custom:role"] ?? "")));
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: "/api/:path*",
};
