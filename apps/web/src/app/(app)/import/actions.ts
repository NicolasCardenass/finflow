"use server";

import { importStatementSchema, type ImportResultDto } from "@finflow/shared";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ApiError, mutate } from "@/lib/api";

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
    const result = await mutate<ImportResultDto>("/imports/statement", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    if (!input.dryRun) {
      revalidatePath("/transactions");
      revalidatePath("/dashboard");
    }
    return { ok: true, result };
  } catch (error) {
    unstable_rethrow(error); // the redirect to sign-in
    if (error instanceof ApiError && error.status < 500) return { ok: false, error: error.message };
    return { ok: false, error: "The import service is unavailable. Please try again." };
  }
}
