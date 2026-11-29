import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./api-client";

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function memoryTokens(initial: string | null = null) {
  let value = initial;
  return {
    get: vi.fn(async () => value),
    set: vi.fn(async (token: string) => void (value = token)),
    clear: vi.fn(async () => void (value = null)),
    peek: () => value,
  };
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

function setup(handler: Handler, refreshToken: string | null = "r1") {
  const tokens = memoryTokens(refreshToken);
  const fetch = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) =>
    handler(String(url), init),
  );
  const onSessionExpired = vi.fn();
  const client = createApiClient({
    baseUrl: "http://api.test/api",
    tokens,
    fetch: fetch as typeof globalThis.fetch,
    onSessionExpired,
  });
  return { client, fetch, tokens, onSessionExpired };
}

const auth = (init: RequestInit) => new Headers(init.headers).get("Authorization");

describe("createApiClient", () => {
  it("restores the session from the stored refresh token on the first request", async () => {
    const { client, tokens } = setup((url, init) => {
      if (url.endsWith("/auth/refresh"))
        return json(200, { accessToken: "a1", refreshToken: "r2" });
      expect(auth(init)).toBe("Bearer a1");
      return json(200, { id: "u1" });
    });

    await expect(client.request("/auth/me")).resolves.toEqual({ id: "u1" });
    expect(tokens.peek()).toBe("r2");
  });

  it("refreshes once and retries when the access token expired", async () => {
    let meCalls = 0;
    const { client, fetch } = setup((url, init) => {
      if (url.endsWith("/auth/refresh"))
        return json(200, { accessToken: "a2", refreshToken: "r2" });
      meCalls++;
      return auth(init) === "Bearer a2"
        ? json(200, { ok: true })
        : json(401, { message: "Expired" });
    });
    await client.setSession({
      accessToken: "stale",
      refreshToken: "r1",
      expiresIn: 900,
      tokenType: "Bearer",
    });

    await expect(client.request("/auth/me")).resolves.toEqual({ ok: true });
    expect(meCalls).toBe(2);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("shares one refresh between concurrent requests", async () => {
    let refreshes = 0;
    const { client } = setup(async (url, init) => {
      if (url.endsWith("/auth/refresh")) {
        refreshes++;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return json(200, { accessToken: "a2", refreshToken: "r2" });
      }
      return auth(init) === "Bearer a2" ? json(200, {}) : json(401, {});
    });
    await client.setSession({
      accessToken: "stale",
      refreshToken: "r1",
      expiresIn: 900,
      tokenType: "Bearer",
    });

    await Promise.all([client.request("/a"), client.request("/b"), client.request("/c")]);
    expect(refreshes).toBe(1);
  });

  it("clears the session and notifies when the refresh token is rejected", async () => {
    const { client, tokens, onSessionExpired } = setup((url) =>
      url.endsWith("/auth/refresh")
        ? json(401, { message: "Invalid" })
        : json(401, { message: "Unauthorized" }),
    );
    await client.setSession({
      accessToken: "stale",
      refreshToken: "r1",
      expiresIn: 900,
      tokenType: "Bearer",
    });

    await expect(client.request("/auth/me")).rejects.toMatchObject({ status: 401 });
    expect(tokens.peek()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledOnce();
  });

  it("turns validation errors into field errors", async () => {
    const { client } = setup(() =>
      json(400, {
        message: "Validation failed",
        errors: [
          { path: "email", message: "Invalid email" },
          { path: "email", message: "Second message is ignored" },
        ],
      }),
    );

    const error = await client.publicRequest("/auth/register").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, fieldErrors: { email: "Invalid email" } });
  });

  it("returns undefined for 204 responses", async () => {
    const { client } = setup(() => json(204, null));
    await client.setSession({
      accessToken: "a1",
      refreshToken: "r1",
      expiresIn: 900,
      tokenType: "Bearer",
    });
    await expect(client.request("/transactions/1", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
