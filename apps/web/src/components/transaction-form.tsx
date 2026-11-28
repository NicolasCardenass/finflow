"use client";

import type { AccountDto, CategoryDto, TransactionDto } from "@finflow/shared";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { TransactionFormState } from "@/app/(app)/transactions/actions";
import { centsToInput } from "@/lib/forms";
import { errorProps, Field, inputClass } from "./field";

type Kind = TransactionDto["kind"];

type Props = {
  action: (state: TransactionFormState, formData: FormData) => Promise<TransactionFormState>;
  accounts: AccountDto[];
  categories: CategoryDto[];
  transaction?: TransactionDto;
  today: string;
};

export function TransactionForm({ action, accounts, categories, transaction, today }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [kind, setKind] = useState<Kind>(transaction?.kind ?? "expense");
  const errors = state.fieldErrors ?? {};
  // After a failed submit, show what was typed; otherwise the saved values.
  const value = (name: string, saved?: string | null) => state.values?.[name] ?? saved ?? "";
  // Only categories of the selected kind make sense (no "Salary" expense).
  const options = categories.filter((category) => category.kind === kind);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Type</legend>
        <div className="mt-1 inline-flex rounded-lg border border-slate-300 bg-white p-1">
          {(["expense", "income"] as const).map((option) => (
            <label
              key={option}
              className="cursor-pointer rounded-md px-4 py-1.5 text-sm font-medium text-slate-600 has-checked:bg-emerald-600 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-emerald-500/40"
            >
              <input
                type="radio"
                name="kind"
                value={option}
                checked={kind === option}
                onChange={() => setKind(option)}
                className="sr-only"
              />
              {option === "expense" ? "Expense" : "Income"}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="amount" label="Amount (R$)" error={errors.amount}>
          <input
            id="amount"
            name="amount"
            inputMode="decimal"
            placeholder="0,00"
            defaultValue={value(
              "amount",
              transaction ? centsToInput(transaction.amountCents) : undefined,
            )}
            className={inputClass}
            {...errorProps("amount", errors.amount)}
          />
        </Field>
        <Field id="occurredOn" label="Date" error={errors.occurredOn}>
          <input
            id="occurredOn"
            name="occurredOn"
            type="date"
            defaultValue={value("occurredOn", transaction?.occurredOn ?? today)}
            className={inputClass}
            {...errorProps("occurredOn", errors.occurredOn)}
          />
        </Field>
      </div>

      <Field id="description" label="Description" error={errors.description}>
        <input
          id="description"
          name="description"
          maxLength={140}
          defaultValue={value("description", transaction?.description)}
          className={inputClass}
          {...errorProps("description", errors.description)}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="accountId" label="Account" error={errors.accountId}>
          <select
            id="accountId"
            name="accountId"
            defaultValue={value("accountId", transaction?.account.id ?? accounts[0]?.id)}
            className={inputClass}
            {...errorProps("accountId", errors.accountId)}
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="categoryId" label="Category" error={errors.categoryId}>
          {/* Re-mount when the kind changes so the selection resets to a valid option. */}
          <select
            key={kind}
            id="categoryId"
            name="categoryId"
            defaultValue={
              transaction?.kind === kind ? value("categoryId", transaction.category?.id) : ""
            }
            className={inputClass}
            {...errorProps("categoryId", errors.categoryId)}
          >
            <option value="">Uncategorized</option>
            {options.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field id="notes" label="Notes (optional)" error={errors.notes}>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={1000}
          defaultValue={value("notes", transaction?.notes)}
          className={inputClass}
          {...errorProps("notes", errors.notes)}
        />
      </Field>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
        >
          {pending ? "Saving…" : transaction ? "Save changes" : "Add transaction"}
        </button>
        <Link
          href="/transactions"
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
