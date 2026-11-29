import { useState } from "react";
import type { z } from "zod";
import { ApiError } from "@/lib/api-client";

type Errors = Record<string, string>;

/**
 * Validates with a shared zod schema before calling the API, and maps API
 * errors back onto the fields so both sources look the same to the user.
 */
export function useAuthForm<S extends z.ZodType>(
  schema: S,
  submit: (data: z.output<S>) => Promise<void>,
) {
  const [fieldErrors, setFieldErrors] = useState<Errors>({});
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(values: Record<string, string>) {
    setError(undefined);
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errors: Errors = {};
      for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await submit(parsed.data);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status < 500) {
        setError(caught.message);
        setFieldErrors(caught.fieldErrors);
      } else {
        setError("Can't reach FinFlow right now. Check your connection and try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return { fieldErrors, error, submitting, handleSubmit };
}
