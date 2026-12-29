import "server-only";
import type { AuthTokens } from "@finflow/shared";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "./env";
import { clearSession, readSession, saveSession } from "./session";
import { PAGE_HEADER, safePath } from "./url";

export type FieldErrors = Partial<Record<string, string>>;

/** An error answered by the API, with its status and validation messages per field. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ErrorBody = { message?: string | string[]; errors?: { path: string; message: string }[] };

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody;
  const message = Array.isArray(body.message) ? body.message.join(", ") : body.message;
  const fieldErrors: FieldErrors = {};
  for (const error of body.errors ?? []) fieldErrors[error.path] ??= error.message;
  return new ApiError(response.status, message ?? response.statusText, fieldErrors);
}

function send(path: string, init: RequestInit, accessToken?: string): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      ...init.headers,
    },
    cache: "no-store",
  });
}

async function parse<T>(response: Response): Promise<T> {
  if (!response.ok) throw await toApiError(response);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Call the API without credentials (sign in, sign up, refresh). */
export async function publicApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  return parse<T>(await send(path, init));
}

/**
 * Read from the API as the signed-in user, while rendering a page. When the
 * access token is missing or expired, the user is sent through
 * /api/session/refresh, which renews the tokens and comes back to `returnTo`,
 * by default the page being visited (Server Components can't set cookies).
 */
export async function api<T>(path: string, init: RequestInit = {}, returnTo?: string): Promise<T> {
  const { accessToken, refreshToken } = await readSession();
  const next = returnTo ?? safePath((await headers()).get(PAGE_HEADER));
  const refresh = `/api/session/refresh?next=${encodeURIComponent(next)}`;
  if (!accessToken) redirect(refreshToken ? refresh : "/login");

  const response = await send(path, init, accessToken);
  if (response.status === 401) redirect(refresh);
  return parse<T>(response);
}

/**
 * Call the API as the signed-in user from a Server Action. An expired session is
 * renewed here and the request repeated once. Redirecting to the refresh route
 * would lose the change and, because Next.js follows an action's redirect on the
 * server, spend the refresh token without the browser receiving the new one.
 */
export async function mutate<T>(path: string, init: RequestInit): Promise<T> {
  const { accessToken, refreshToken } = await readSession();
  if (accessToken) {
    const response = await send(path, init, accessToken);
    if (response.status !== 401) return parse<T>(response);
  }
  return parse<T>(await send(path, init, await renewSession(refreshToken)));
}

/** Rotate the tokens and return the new access token; sign-in if that's refused. */
async function renewSession(refreshToken?: string): Promise<string> {
  if (!refreshToken) redirect("/login");
  try {
    const tokens = await publicApi<AuthTokens>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    });
    await saveSession(tokens);
    return tokens.accessToken;
  } catch (error) {
    // The API being unavailable doesn't mean the session is over.
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
  }
  await clearSession();
  redirect("/login");
}
