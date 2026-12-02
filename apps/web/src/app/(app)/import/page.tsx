import type { AccountDto } from "@finflow/shared";
import type { Metadata } from "next";
import { StatementImport } from "@/components/statement-import";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Import statement" };

export default async function ImportPage() {
  const accounts = (await api<AccountDto[]>("/accounts", {}, "/import")).filter(
    (account) => !account.archived,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Import statement</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Upload a CSV export from your bank with date, description and amount columns. You&apos;ll
          see a preview first: rows already recorded are skipped and categories are suggested from
          your history.{" "}
          <a
            href="/sample-statement.csv"
            download
            className="font-medium text-emerald-700 hover:underline"
          >
            Download a sample file
          </a>
          .
        </p>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-slate-500">Create an account before importing a statement.</p>
      ) : (
        <StatementImport accounts={accounts} />
      )}
    </div>
  );
}
