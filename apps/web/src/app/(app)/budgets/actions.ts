"use server";

import { createBudgetSchema, parseMoneyInput, updateBudgetSchema } from "@finflow/shared";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ApiError, mutate, type FieldErrors } from "@/lib/api";
import { formFields, zodFieldErrors } from "@/lib/forms";

export type BudgetFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string | null>;
};

const RENAME = { limitCents: "limit" };

async function send(path: string, init: RequestInit): Promise<BudgetFormState> {
  try {
    await mutate(path, init);
  } catch (error) {
    unstable_rethrow(error); // the redirect to sign-in
    if (error instanceof ApiError && error.status < 500) {
      return { error: error.message, fieldErrors: error.fieldErrors };
    }
    return { error: "Could not save the budget. Please try again." };
  }
  // Re-render the page with fresh numbers; the form keeps its place.
  revalidatePath("/budgets");
  revalidatePath("/dashboard");
  return { ok: true };
}

function readLimit(values: Record<string, string | null>) {
  return parseMoneyInput(values.limit ?? "");
}

export async function createBudget(
  month: string,
  _state: BudgetFormState,
  formData: FormData,
): Promise<BudgetFormState> {
  const values = formFields(formData);
  const limitCents = readLimit(values);
  if (limitCents === null) return { fieldErrors: { limit: "Enter a limit such as 500" }, values };

  const parsed = createBudgetSchema.safeParse({ categoryId: values.categoryId, month, limitCents });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error, RENAME), values };

  const result = await send("/budgets", { method: "POST", body: JSON.stringify(parsed.data) });
  return result.ok ? result : { ...result, values };
}

export async function updateBudget(
  id: string,
  _state: BudgetFormState,
  formData: FormData,
): Promise<BudgetFormState> {
  const values = formFields(formData);
  const limitCents = readLimit(values);
  if (limitCents === null) return { fieldErrors: { limit: "Enter a limit such as 500" }, values };

  const parsed = updateBudgetSchema.safeParse({ limitCents });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error, RENAME), values };

  const result = await send(`/budgets/${id}`, {
    method: "PATCH",
    body: JSON.stringify(parsed.data),
  });
  return result.ok ? result : { ...result, values };
}

export async function deleteBudget(id: string): Promise<void> {
  await send(`/budgets/${id}`, { method: "DELETE" });
}
