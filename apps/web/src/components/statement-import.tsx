"use client";

import type { AccountDto, ImportResultDto } from "@finflow/shared";
import Link from "next/link";
import { useState, useTransition } from "react";
import { runImport } from "@/app/(app)/import/actions";
import { readTextFile } from "@/lib/read-text-file";
import { inputClass } from "./field";
import { CategoryBadge, formatDay } from "./transaction-row";
import { money } from "@/lib/format";

type Step =
  | { name: "choose" }
  | { name: "preview"; result: ImportResultDto }
  | { name: "done"; result: ImportResultDto };

export function StatementImport({ accounts }: { accounts: AccountDto[] }) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null);
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run(dryRun: boolean) {
    if (!file) return setError("Choose a CSV file first.");
    setError(undefined);
    startTransition(async () => {
      const response = await runImport({ accountId, csv: file.csv, dryRun });
      if (!response.ok) return setError(response.error);
      setStep(
        dryRun
          ? { name: "preview", result: response.result }
          : { name: "done", result: response.result },
      );
    });
  }

  if (step.name === "done") {
    const { imported, duplicates } = step.result;
    return (
      <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
        <p className="font-semibold text-emerald-900">
          {imported} {imported === 1 ? "transaction" : "transactions"} imported.
        </p>
        {duplicates > 0 && (
          <p className="mt-1 text-sm text-emerald-800">
            {duplicates} already recorded and skipped.
          </p>
        )}
        <div className="mt-4 flex gap-3">
          <Link
            href="/transactions"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            View transactions
          </Link>
          <button
            type="button"
            onClick={() => {
              setFile(null);
              setStep({ name: "choose" });
            }}
            className="rounded-lg px-3 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
          >
            Import another file
          </button>
        </div>
      </div>
    );
  }

  const preview = step.name === "preview" ? step.result : null;
  const newRows = preview ? preview.rows.length - preview.duplicates : 0;

  return (
    <div className="space-y-6">
      <form
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          run(true);
        }}
      >
        <label className="text-sm font-medium text-slate-700">
          Account
          <select
            value={accountId}
            onChange={(event) => {
              setAccountId(event.target.value);
              setStep({ name: "choose" });
            }}
            className={inputClass}
          >
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (event) => {
              const chosen = event.target.files?.[0];
              setStep({ name: "choose" });
              setFile(chosen ? { name: chosen.name, csv: await readTextFile(chosen) } : null);
            }}
            className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-sm`}
          />
        </label>
        <button
          type="submit"
          disabled={pending || !file}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
        >
          {pending && !preview ? "Reading…" : "Preview"}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {preview && (
        <section aria-label="Import preview" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600" aria-live="polite">
              <strong className="text-slate-900">{newRows} new</strong>
              {preview.duplicates > 0 && <> · {preview.duplicates} already recorded</>}
              {preview.errors.length > 0 && <> · {preview.errors.length} with problems</>}
            </p>
            <button
              type="button"
              onClick={() => run(false)}
              disabled={pending || newRows === 0}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {pending
                ? "Importing…"
                : `Import ${newRows} ${newRows === 1 ? "transaction" : "transactions"}`}
            </button>
          </div>

          {preview.errors.length > 0 && (
            <details className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <summary className="cursor-pointer font-medium">
                {preview.errors.length} {preview.errors.length === 1 ? "line" : "lines"} will be
                skipped
              </summary>
              <ul className="mt-2 space-y-1">
                {preview.errors.map((problem) => (
                  <li key={problem.line}>
                    Line {problem.line}: {problem.message}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Line
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Description
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Amount
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.rows.map((row) => (
                  <tr key={row.line} className={row.duplicate ? "text-slate-400" : undefined}>
                    <td className="px-4 py-2.5 tabular-nums">{row.line}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatDay(row.occurredOn)}</td>
                    <td className="px-4 py-2.5 font-medium">{row.description}</td>
                    <td className="px-4 py-2.5">
                      <CategoryBadge category={row.category} />
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-medium whitespace-nowrap tabular-nums ${row.kind === "income" && !row.duplicate ? "text-emerald-700" : ""}`}
                    >
                      {row.kind === "income" ? "+" : "−"}
                      {money(row.amountCents)}
                    </td>
                    <td className="px-4 py-2.5">
                      {row.duplicate ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                          Duplicate
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                          New
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
