import { describe, expect, it } from "vitest";
import { pageWindow, safePath, toQueryString } from "./url";

describe("toQueryString", () => {
  it("skips empty values and encodes the rest", () => {
    expect(toQueryString({ search: "café & bar", page: 2, kind: undefined, from: "" })).toBe(
      "?search=caf%C3%A9+%26+bar&page=2",
    );
  });

  it("returns an empty string when there are no values", () => {
    expect(toQueryString({ search: null })).toBe("");
  });
});

describe("pageWindow", () => {
  it("lists every page when there are few", () => {
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  });

  it("collapses distant pages into gaps", () => {
    expect(pageWindow(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(pageWindow(1, 12)).toEqual([1, 2, null, 12]);
  });

  it("handles an empty result", () => {
    expect(pageWindow(1, 0)).toEqual([]);
  });
});

describe("safePath", () => {
  it("keeps paths of this site with their query", () => {
    expect(safePath("/transactions?kind=income&page=2")).toBe("/transactions?kind=income&page=2");
    expect(safePath("/budgets?next=https://evil.test")).toBe("/budgets?next=https://evil.test");
  });

  it.each([
    "https://evil.test/",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "/.//evil.test",
    "/a/..//evil.test",
    "//",
    "javascript:alert(1)",
    "dashboard",
    "",
    null,
  ])("replaces %j with the fallback", (value) => {
    expect(safePath(value)).toBe("/dashboard");
  });
});
