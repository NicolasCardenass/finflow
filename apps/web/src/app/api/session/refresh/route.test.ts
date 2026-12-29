import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { publicApi } from "@/lib/api";
import { clearSession, readSession, saveSession } from "@/lib/session";
import { GET } from "./route";

vi.mock("@/lib/api", () => ({ publicApi: vi.fn() }));
vi.mock("@/lib/session", () => ({
  clearSession: vi.fn(),
  readSession: vi.fn(),
  saveSession: vi.fn(),
}));

const SITE = "http://localhost:3000";
/** Where the browser, which is at SITE, goes next. */
const refresh = async (next: string, server = SITE) => {
  const url = `${server}/api/session/refresh?next=${encodeURIComponent(next)}`;
  const response = await GET(new NextRequest(url));
  return new URL(response.headers.get("location")!, SITE).href;
};

describe("GET /api/session/refresh", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(readSession).mockResolvedValue({ refreshToken: "old" });
  });

  it("renews the tokens and returns to the page the user was on", async () => {
    const tokens = { accessToken: "a", refreshToken: "b", expiresIn: 900, tokenType: "Bearer" };
    vi.mocked(publicApi).mockResolvedValue(tokens);

    expect(await refresh("/transactions?kind=income")).toBe(`${SITE}/transactions?kind=income`);
    expect(saveSession).toHaveBeenCalledWith(tokens);
  });

  it("keeps the browser's address when the server listens on another one", async () => {
    expect(await refresh("/budgets", "http://0.0.0.0:3000")).toBe(`${SITE}/budgets`);
  });

  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/.//evil.test"])(
    "never leaves the site for %s",
    async (next) => {
      expect(await refresh(next)).toBe(`${SITE}/dashboard`);
    },
  );

  it("asks for a new sign-in when the refresh token is rejected", async () => {
    vi.mocked(publicApi).mockRejectedValue(new Error("401"));

    expect(await refresh("/budgets")).toBe(`${SITE}/login`);
    expect(clearSession).toHaveBeenCalled();
  });
});
