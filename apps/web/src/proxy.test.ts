import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { PAGE_HEADER } from "./lib/url";
import { proxy } from "./proxy";

function visit(path: string, headers: Record<string, string> = {}, method = "GET") {
  return proxy(new NextRequest(`http://localhost:3000${path}`, { headers, method }));
}
// How Next.js hands request headers changed by the proxy over to the page.
const forwarded = (response: Response) =>
  response.headers.get(`x-middleware-request-${PAGE_HEADER}`);

describe("proxy", () => {
  const signedIn = { cookie: "ff_access=token; ff_refresh=token" };
  const expired = { cookie: "ff_refresh=token" };

  it("tells the page which URL was requested, replacing any value sent by the client", () => {
    const response = visit("/transactions?kind=income", {
      ...signedIn,
      [PAGE_HEADER]: "https://evil.test",
    });

    expect(forwarded(response)).toBe("/transactions?kind=income");
  });

  it("renews an expired session and comes back to the same page", () => {
    const location = new URL(visit("/transactions?kind=income", expired).headers.get("location")!);

    expect(location.pathname).toBe("/api/session/refresh");
    expect(location.searchParams.get("next")).toBe("/transactions?kind=income");
  });

  it("doesn't redirect form submissions", () => {
    expect(visit("/transactions/new", expired, "POST").headers.get("location")).toBeNull();
  });

  it("sends signed-out users to sign-in and signed-in users past it", () => {
    expect(visit("/budgets").headers.get("location")).toBe("http://localhost:3000/login");
    expect(
      visit("/login", { cookie: "ff_access=; ff_refresh=" }).headers.get("location"),
    ).toBeNull();
    expect(visit("/login", signedIn).headers.get("location")).toBe(
      "http://localhost:3000/dashboard",
    );
  });
});
