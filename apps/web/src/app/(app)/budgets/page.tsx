import { yearMonth, type BudgetDto, type CategoryDto } from "@finflow/shared";
import type { Metadata } from "next";
import { BudgetProgress } from "@/components/budget-progress";
import { EditLimitForm, NewBudgetForm } from "@/components/budget-forms";
import { Card } from "@/components/card";
import { DeleteButton } from "@/components/delete-button";
import { MonthPicker } from "@/components/month-picker";
import { api } from "@/lib/api";
import { centsToInput } from "@/lib/forms";
import { formatMonth, money, percent, toYearMonth } from "@/lib/format";
import { createBudget, deleteBudget, updateBudget } from "./actions";

export const metadata: Metadata = { title: "Budgets" };

type Props = { searchParams: Promise<{ month?: string }> };

export default async function BudgetsPage({ searchParams }: Props) {
  const params = await searchParams;
  const month = yearMonth.safeParse(params.month).data ?? toYearMonth(new Date());
  const get = <T,>(path: string) => api<T>(path, {}, `/budgets?month=${month}`);

  const [budgets, categories] = await Promise.all([
    get<BudgetDto[]>(`/budgets?month=${month}`),
    get<CategoryDto[]>("/categories"),
  ]);

  const budgeted = new Set(budgets.map((budget) => budget.category.id));
  const available = categories.filter(
    (category) => category.kind === "expense" && !budgeted.has(category.id),
  );
  const totalLimit = budgets.reduce((sum, budget) => sum + budget.limitCents, 0);
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spentCents, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Budgets</h1>
        <MonthPicker month={month} basePath="/budgets" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {budgets.length > 0 && (
            <p className="text-sm text-slate-600">
              {money(totalSpent)} spent of {money(totalLimit)} budgeted
              {totalLimit > 0 && ` (${percent(totalSpent / totalLimit)})`}.
            </p>
          )}
          {budgets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
              No budgets for {formatMonth(month)} yet. Add one to track a category&apos;s spending.
            </div>
          ) : (
            <ul className="space-y-3">
              {budgets.map((budget) => (
                <li key={budget.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <BudgetProgress budget={budget} />
                  <div className="mt-4 flex flex-wrap items-start justify-between gap-2 border-t border-slate-100 pt-3">
                    <EditLimitForm
                      id={budget.id}
                      action={updateBudget.bind(null, budget.id, month)}
                      limit={centsToInput(budget.limitCents)}
                      label={`${budget.category.name} limit (R$)`}
                    />
                    <DeleteButton
                      action={deleteBudget.bind(null, budget.id, month)}
                      confirmMessage={`Delete the ${budget.category.name} budget for ${formatMonth(month)}?`}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card title="New budget" className="h-fit">
          <NewBudgetForm action={createBudget.bind(null, month)} categories={available} />
        </Card>
      </div>
    </div>
  );
}
