import { describe, expect, it } from "vitest";
import { isoDay, parseBrazilianDate, toBrazilianDate } from "./dates";

describe("dates", () => {
  it("formats local days and shifts across month boundaries", () => {
    const date = new Date(2026, 2, 1, 12); // 1 March 2026, local time
    expect(isoDay(date)).toBe("2026-03-01");
    expect(isoDay(date, -1)).toBe("2026-02-28");
  });

  it("parses DD/MM/YYYY and rejects impossible dates", () => {
    expect(parseBrazilianDate("5/11/2026")).toBe("2026-11-05");
    expect(parseBrazilianDate(" 29/02/2028 ")).toBe("2028-02-29");
    expect(parseBrazilianDate("29/02/2026")).toBeNull();
    expect(parseBrazilianDate("2026-11-05")).toBeNull();
  });

  it("round-trips to the Brazilian format", () => {
    expect(toBrazilianDate("2026-11-05")).toBe("05/11/2026");
  });
});
