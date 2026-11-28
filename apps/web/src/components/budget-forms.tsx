"use client";

import type { CategoryDto } from "@finflow/shared";
import { useActionState, useEffect, useRef } from "react";
import type { BudgetFormState } from "@/app/(app)/budgets/actions";
import { errorProps, Field, inputClass } from "./field";

type Action = (state: BudgetFormState, formData: FormData) => Promise<BudgetFormState>;

/** Add a budget for one of the categories that don't have one this month. */
export function NewBudgetForm({
  action,
  categories,
}: {
  action: Action;
  categories: CategoryDto[];
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  const errors = state.fieldErrors ?? {};

  // Clear the inputs after a successful save.
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  if (categories.length === 0) {
    return <p className="text-sm text-slate-500">Every expense category has a budget.</p>;
  }

  return (
    <form ref={form} action={formAction} className="space-y-4" noValidate>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <Field id="new-categoryId" label="Category" error={errors.categoryId}>
        <select
          id="new-categoryId"
          name="categoryId"
          defaultValue={state.values?.categoryId ?? categories[0].id}
          className={inputClass}
          {...errorProps("new-categoryId", errors.categoryId)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="new-limit" label="Monthly limit (R$)" error={errors.limit}>
        <input
          id="new-limit"
          name="limit"
          inputMode="decimal"
          placeholder="500,00"
          defaultValue={state.values?.limit ?? ""}
          className={inputClass}
          {...errorProps("new-limit", errors.limit)}
        />
      </Field>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add budget"}
      </button>
    </form>
  );
}

/** Inline form to change a budget's limit. */
export function EditLimitForm({
  id,
  action,
  limit,
  label,
}: {
  id: string;
  action: Action;
  limit: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const error = state.error ?? state.fieldErrors?.limit;
  const inputId = `limit-${id}`;
  return (
    <form action={formAction} className="flex flex-wrap items-start gap-2" noValidate>
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <input
        id={inputId}
        name="limit"
        inputMode="decimal"
        defaultValue={state.values?.limit ?? limit}
        className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 aria-invalid:border-red-400"
        {...errorProps(inputId, error)}
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-slate-300 px-2.5 py-1 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {error && (
        <p id={`${inputId}-error`} className="w-full text-xs text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
