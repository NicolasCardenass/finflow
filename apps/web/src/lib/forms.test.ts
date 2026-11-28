import { z } from "zod";
import { describe, expect, it } from "vitest";
import { centsToInput, formFields, parseMoneyInput, zodFieldErrors } from "./forms";

describe("parseMoneyInput", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["12,50", 1250],
    ["1.234,56", 123456],
    ["R$ 1.234,56", 123456],
    ["1234.56", 123456],
  ])("parses %s", (text, cents) => {
    expect(parseMoneyInput(text)).toBe(cents);
  });

  it.each(["", "abc", "12,345", "1,234.56"])("rejects %s", (text) => {
    expect(parseMoneyInput(text)).toBeNull();
  });
});

describe("centsToInput", () => {
  it("formats cents with a decimal comma", () => {
    expect(centsToInput(123456)).toBe("1234,56");
    expect(centsToInput(5)).toBe("0,05");
  });
});

describe("zodFieldErrors", () => {
  it("keeps the first message per field and renames fields", () => {
    const schema = z.object({ amountCents: z.number().positive(), name: z.string().min(3) });
    const result = schema.safeParse({ amountCents: -1, name: "a" });
    expect(result.success).toBe(false);
    const errors = zodFieldErrors(result.error!, { amountCents: "amount" });
    expect(Object.keys(errors).sort()).toEqual(["amount", "name"]);
  });
});

describe("formFields", () => {
  it("trims values, turns blanks into null and skips framework fields", () => {
    const data = new FormData();
    data.set("description", "  Lunch ");
    data.set("notes", "   ");
    data.set("$ACTION_ID_abc", "");
    expect(formFields(data)).toEqual({ description: "Lunch", notes: null });
  });
});
