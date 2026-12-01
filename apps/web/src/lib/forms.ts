import type { z } from "zod";
import type { FieldErrors } from "./api";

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
