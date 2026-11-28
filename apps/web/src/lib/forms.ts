import { toCents } from "@finflow/shared";
import type { z } from "zod";
import type { FieldErrors } from "./api";

/**
 * Parse money typed by a person into cents. Accepts "1234.5", "1234,50",
 * "1.234,56" and "R$ 12" (Brazilian thousands separators and symbol).
 * Returns null when the text is not a valid amount.
 */
export function parseMoneyInput(text: string): number | null {
  let value = text.replace(/R\$|\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) value = value.replace(/\./g, "");
  try {
    return toCents(value);
  } catch {
    return null;
  }
}

/** Cents as the text an amount input starts with: 123456 → "1234,56". */
export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** First message per top-level field, optionally renaming API fields to form fields. */
export function zodFieldErrors(
  error: z.ZodError,
  rename: Record<string, string> = {},
): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[rename[key] ?? key] ??= issue.message;
  }
  return errors;
}

/** Text form fields as a plain object; empty strings become null. */
export function formFields(formData: FormData): Record<string, string | null> {
  const fields: Record<string, string | null> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string" && !key.startsWith("$")) fields[key] = value.trim() || null;
  }
  return fields;
}
