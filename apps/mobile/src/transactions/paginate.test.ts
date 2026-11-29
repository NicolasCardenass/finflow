import { describe, expect, it } from "vitest";
import { hasMore, mergePage } from "./paginate";

const page = (n: number, ids: string[], totalPages = 3) => ({
  items: ids.map((id) => ({ id })),
  page: n,
  pageSize: 2,
  total: totalPages * 2,
  totalPages,
});

describe("mergePage", () => {
  it("replaces the list with the first page", () => {
    expect(mergePage([{ id: "old" }], page(1, ["a", "b"]))).toEqual([{ id: "a" }, { id: "b" }]);
  });

  it("appends later pages without duplicates", () => {
    const merged = mergePage([{ id: "a" }, { id: "b" }], page(2, ["b", "c"]));
    expect(merged.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });
});

describe("hasMore", () => {
  it("is true until the last page", () => {
    expect(hasMore({ page: 1, totalPages: 3 })).toBe(true);
    expect(hasMore({ page: 3, totalPages: 3 })).toBe(false);
    expect(hasMore({ page: 1, totalPages: 0 })).toBe(false);
  });
});
