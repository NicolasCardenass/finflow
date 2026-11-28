import type { AccountDto, CategoryDto } from "@finflow/shared";
import type { Metadata } from "next";
import { TransactionForm } from "@/components/transaction-form";
import { api } from "@/lib/api";
import { saveTransaction } from "../actions";

export const metadata: Metadata = { title: "New transaction" };

export default async function NewTransactionPage() {
  const get = <T,>(path: string) => api<T>(path, {}, "/transactions/new");
  const [accounts, categories] = await Promise.all([
    get<AccountDto[]>("/accounts"),
    get<CategoryDto[]>("/categories"),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">New transaction</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <TransactionForm
          action={saveTransaction.bind(null, null)}
          accounts={accounts.filter((account) => !account.archived)}
          categories={categories}
          today={new Date().toISOString().slice(0, 10)}
        />
      </div>
    </div>
  );
}
