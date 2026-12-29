import type { AuthTokens } from "@finflow/shared";
import { NextResponse, type NextRequest } from "next/server";
import { publicApi } from "@/lib/api";
import { clearSession, readSession, saveSession } from "@/lib/session";
import { safePath } from "@/lib/url";

/**
 * Redirect with a relative Location. `request.url` has the address the server
 * listens on (0.0.0.0 in Docker), where the browser has no session cookies.
 */
function redirectTo(path: string): NextResponse {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}

/**
 * Renew the token pair with the refresh token cookie, then return to the page
 * that needed it. Server Components redirect here because only Route Handlers
 * and Server Actions can write cookies.
 */
export async function GET(request: NextRequest) {
  const next = safePath(request.nextUrl.searchParams.get("next"));
  const { refreshToken } = await readSession();

  if (refreshToken) {
    try {
      const tokens = await publicApi<AuthTokens>("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      });
      await saveSession(tokens);
      return redirectTo(next);
    } catch {
      // Expired, revoked or reused: fall through to a fresh sign-in.
    }
  }
  await clearSession();
  return redirectTo("/login");
}
