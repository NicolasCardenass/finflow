import type { AuthTokens } from "@finflow/shared";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type TokenStore = {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
};

type ClientOptions = {
  baseUrl: string;
  tokens: TokenStore;
  fetch?: typeof fetch;
  /** Called when the session can't be renewed, so the app can show sign-in. */
  onSessionExpired?: () => void;
};

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    message?: string | string[];
    errors?: { path: string; message: string }[];
  } | null;
  const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
  const fieldErrors: Record<string, string> = {};
  for (const error of body?.errors ?? []) fieldErrors[error.path] ??= error.message;
  return new ApiError(
    response.status,
    message ?? `Request failed (${response.status})`,
    fieldErrors,
  );
}

/**
 * Small fetch wrapper for the FinFlow API.
 *
 * - Adds the in-memory access token to every request.
 * - On a 401 it renews the token pair once with the stored refresh token and
 *   retries. Concurrent requests share the same refresh, because the API
 *   rotates refresh tokens and treats reuse as theft.
 */
export function createApiClient({
  baseUrl,
  tokens,
  fetch = globalThis.fetch,
  onSessionExpired,
}: ClientOptions) {
  let accessToken: string | null = null;
  let refreshing: Promise<boolean> | null = null;

  async function send(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (init.body) headers.set("Content-Type", "application/json");
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    return fetch(`${baseUrl}${path}`, { ...init, headers });
  }

  async function parse<T>(response: Response): Promise<T> {
    if (!response.ok) throw await toApiError(response);
    return (response.status === 204 ? undefined : await response.json()) as T;
  }

  /** Store a fresh token pair (after sign-in, sign-up or refresh). */
  async function setSession(pair: AuthTokens): Promise<void> {
    accessToken = pair.accessToken;
    await tokens.set(pair.refreshToken);
  }

  async function clearSession(): Promise<void> {
    accessToken = null;
    await tokens.clear();
  }

  async function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      const refreshToken = await tokens.get();
      if (!refreshToken) return false;
      const response = await send("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) {
        await clearSession();
        return false;
      }
      await setSession((await response.json()) as AuthTokens);
      return true;
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    // No access token yet (e.g. app just opened): try the stored session first.
    if (!accessToken) await refresh();
    let response = await send(path, init);
    if (response.status === 401) {
      if (!(await refresh())) {
        onSessionExpired?.();
        throw await toApiError(response);
      }
      response = await send(path, init);
    }
    return parse<T>(response);
  }

  /** Requests that don't need a session (sign-in, sign-up). */
  async function publicRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    return parse<T>(await send(path, init));
  }

  /** The stored refresh token, used to revoke the session on sign-out. */
  const currentRefreshToken = () => tokens.get();

  return { request, publicRequest, refresh, setSession, clearSession, currentRefreshToken };
}

export type ApiClient = ReturnType<typeof createApiClient>;
