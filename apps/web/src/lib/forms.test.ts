import { z } from "zod";
import { describe, expect, it } from "vitest";
import { formFields, zodFieldErrors } from "./forms";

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
