"use server";

import { createTransactionSchema, parseMoneyInput, type TransactionDto } from "@finflow/shared";
import { redirect } from "next/navigation";
import { api, ApiError, type FieldErrors } from "@/lib/api";
import { formFields, zodFieldErrors } from "@/lib/forms";

export type TransactionFormState = {
  error?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string | null>;
};

/** The API calls the amount `amountCents`; the form field is `amount`. */
const RENAME = { amountCents: "amount" };

/**
 * Create (no id) or update a transaction. The form is validated with the
 * API's own schema first, so most mistakes never leave the server.
 */
export async function saveTransaction(
  id: string | null,
  _state: TransactionFormState,
  formData: FormData,
): Promise<TransactionFormState> {
  const values = formFields(formData);
  const amountCents = parseMoneyInput(values.amount ?? "");
  if (amountCents === null) {
    return { fieldErrors: { amount: "Enter an amount such as 59,90" }, values };
  }

  const parsed = createTransactionSchema.safeParse({
    ...values,
    amount: undefined,
    amountCents,
    // Required text fields stay strings so the schema reports "is required".
    description: values.description ?? "",
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error, RENAME), values };

  const returnTo = id ? `/transactions/${id}/edit` : "/transactions/new";
  try {
    await api<TransactionDto>(
      id ? `/transactions/${id}` : "/transactions",
      { method: id ? "PATCH" : "POST", body: JSON.stringify(parsed.data) },
      returnTo,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return { error: error.message, fieldErrors: renameKeys(error.fieldErrors), values };
    }
    return { error: "Could not save the transaction. Please try again.", values };
  }
  redirect("/transactions");
}

export async function deleteTransaction(id: string): Promise<void> {
  await api(`/transactions/${id}`, { method: "DELETE" }, `/transactions/${id}/edit`);
  redirect("/transactions");
}

function renameKeys(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).map(([key, message]) => [
      RENAME[key as keyof typeof RENAME] ?? key,
      message,
    ]),
  );
}
