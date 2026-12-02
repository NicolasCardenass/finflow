import { z } from "zod";
import type { EntryKind } from "./categories.js";

/** Largest statement accepted, in characters (roughly 5,000 lines). */
export const MAX_STATEMENT_LENGTH = 500_000;

export const importStatementSchema = z.object({
  accountId: z.uuid(),
  csv: z
    .string()
    .min(1, "The file is empty")
    .max(MAX_STATEMENT_LENGTH, "The file is too large (max. 500 KB)"),
  /** When true (the default) nothing is saved: the response is a preview. */
  dryRun: z.boolean().default(true),
});

export type ImportStatementInput = z.input<typeof importStatementSchema>;

export type StatementRowDto = {
  /** Line number in the uploaded file. */
  line: number;
  occurredOn: string;
  description: string;
  kind: EntryKind;
  amountCents: number;
  /** Category guessed from earlier transactions with the same description. */
  category: { id: string; name: string; color: string } | null;
  /** Already recorded (same account, date, kind, amount and description). */
  duplicate: boolean;
};

export type ImportResultDto = {
  dryRun: boolean;
  rows: StatementRowDto[];
  errors: { line: number; message: string }[];
  /** Rows saved (0 on a dry run). */
  imported: number;
  duplicates: number;
};
