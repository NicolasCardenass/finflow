import { NextResponse, type NextRequest } from "next/server";
import { PAGE_HEADER } from "@/lib/url";

const ACCESS_COOKIE = "ff_access";
const REFRESH_COOKIE = "ff_refresh";
const AUTH_PAGES = ["/login", "/register"];

/**
 * Route-level guard: signed-out users can't open the app and signed-in users
 * skip the auth pages. It only checks that the session cookies exist; the API
 * still verifies the token on every request. When the access token has expired
 * the session is renewed here, before the page renders, because a redirect made
 * while rendering leaves the page blank after a click on a link.
 */
export function proxy(request: NextRequest) {
  // Next.js forwards cookies that a Server Action just deleted as empty ones.
  const has = (cookie: string) => Boolean(request.cookies.get(cookie)?.value);
  const signedIn = has(REFRESH_COOKIE);
  const { pathname } = request.nextUrl;

  if (AUTH_PAGES.includes(pathname)) {
    return signedIn
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : NextResponse.next();
  }
  if (!signedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  const page = pathname + request.nextUrl.search;
  // Only page loads: Server Actions renew the session themselves (see `mutate`).
  if (request.method === "GET" && !has(ACCESS_COOKIE)) {
    const refresh = new URL("/api/session/refresh", request.url);
    refresh.searchParams.set("next", page);
    return NextResponse.redirect(refresh);
  }
  // Layouts can't read the URL, and need it to come back here if the API rejects the token.
  const headers = new Headers(request.headers);
  headers.set(PAGE_HEADER, page);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    {
      // Everything except API routes, Next.js assets and static files.
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
      // Several links are prefetched at once: renewing the session for each would
      // use the same refresh token twice, which the API treats as theft.
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
