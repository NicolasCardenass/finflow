"use server";

import { importStatementSchema, type ImportResultDto } from "@finflow/shared";
import { revalidatePath } from "next/cache";
import { api, ApiError } from "@/lib/api";

export type ImportActionResult =
  { ok: true; result: ImportResultDto } | { ok: false; error: string };

/** Preview (dryRun) or import a statement. Returns errors instead of throwing. */
export async function runImport(input: {
  accountId: string;
  csv: string;
  dryRun: boolean;
}): Promise<ImportActionResult> {
  const parsed = importStatementSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid file" };

  try {
    const result = await api<ImportResultDto>(
      "/imports/statement",
      { method: "POST", body: JSON.stringify(parsed.data) },
      "/import",
    );
    if (!input.dryRun) {
      revalidatePath("/transactions");
      revalidatePath("/dashboard");
    }
    return { ok: true, result };
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return { ok: false, error: error.message };
    return { ok: false, error: "The import service is unavailable. Please try again." };
  }
}
