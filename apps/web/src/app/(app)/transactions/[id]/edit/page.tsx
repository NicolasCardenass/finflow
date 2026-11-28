import type { AccountDto, CategoryDto, TransactionDto } from "@finflow/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/delete-button";
import { TransactionForm } from "@/components/transaction-form";
import { api, ApiError } from "@/lib/api";
import { deleteTransaction, saveTransaction } from "../../actions";

export const metadata: Metadata = { title: "Edit transaction" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }> };

export default async function EditTransactionPage({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const get = <T,>(path: string) => api<T>(path, {}, `/transactions/${id}/edit`);

  const [transaction, accounts, categories] = await Promise.all([
    get<TransactionDto>(`/transactions/${id}`).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    }),
    get<AccountDto[]>("/accounts"),
    get<CategoryDto[]>("/categories"),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Edit transaction</h1>
        <DeleteButton
          action={deleteTransaction.bind(null, id)}
          confirmMessage={`Delete "${transaction.description}"? This can't be undone.`}
        />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <TransactionForm
          action={saveTransaction.bind(null, id)}
          accounts={accounts}
          categories={categories}
          transaction={transaction}
          today={new Date().toISOString().slice(0, 10)}
        />
      </div>
    </div>
  );
}
