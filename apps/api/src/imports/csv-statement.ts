import { parseMoneyInput } from "@finflow/shared";

/**
 * Parser for bank statement CSV exports.
 *
 * Banks disagree on almost everything, so the parser is lenient:
 * - delimiter `;` or `,` (detected from the header line), quoted fields with `""` escapes;
 * - Portuguese or English headers (data/date, descrição/histórico/description, valor/amount);
 * - dates as DD/MM/YYYY or YYYY-MM-DD;
 * - amounts like `-1.234,56`, `1234.56` or `R$ 12,00`. Negative amounts are expenses.
 *
 * Each bad line is reported with its line number instead of failing the whole file.
 */

export type StatementRow = {
  line: number;
  occurredOn: string;
  description: string;
  kind: "income" | "expense";
  amountCents: number;
};

export type StatementError = { line: number; message: string };

export type ParsedStatement = { rows: StatementRow[]; errors: StatementError[] };

export class StatementFormatError extends Error {}

const HEADERS = {
  date: ["data", "date", "data lancamento", "data do lancamento", "data movimento"],
  description: ["descricao", "description", "historico", "lancamento", "memo"],
  amount: ["valor", "amount", "valor (r$)", "value"],
} as const;

type Column = keyof typeof HEADERS;

/** Lowercase, trim and strip accents so "Descrição" matches "descricao". */
const normalize = (header: string) =>
  header.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/** Split one CSV line, honouring quotes. */
export function splitCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      fields.push(field);
      field = "";
    } else {
      field += char;
    }
  }
  fields.push(field);
  return fields.map((value) => value.trim());
}

function detectDelimiter(header: string): string {
  const count = (char: string) => splitCsvLine(header, char).length;
  return count(";") >= count(",") ? ";" : ",";
}

/** "05/11/2026" or "2026-11-05" → "2026-11-05"; null if invalid. */
export function parseStatementDate(text: string): string | null {
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const parts = br ? [br[3], br[2], br[1]] : iso ? [iso[1], iso[2], iso[3]] : null;
  if (!parts) return null;
  const [year, month, day] = parts.map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date.toISOString().slice(0, 10) : null;
}

/** Signed amount in cents: "-1.234,56" → -123456. */
export function parseSignedAmount(text: string): number | null {
  const negative = /^\s*-|\(.*\)|\bD\s*$/i.test(text); // "-10", "(10)" and "10 D" (debit)
  const cents = parseMoneyInput(text.replace(/[-+()]|\b[DC]\s*$/gi, ""));
  return cents === null ? null : negative ? -cents : cents;
}

export function parseStatement(csv: string): ParsedStatement {
  // Strip a UTF-8 BOM (common in Excel exports) and split lines.
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.trim() !== "");
  if (headerIndex === -1) throw new StatementFormatError("The file is empty");

  const headerLine = lines[headerIndex] ?? "";
  const delimiter = detectDelimiter(headerLine);
  const headers = splitCsvLine(headerLine, delimiter).map(normalize);
  const columns = {} as Record<Column, number>;
  for (const column of Object.keys(HEADERS) as Column[]) {
    const index = headers.findIndex((header) =>
      (HEADERS[column] as readonly string[]).includes(header),
    );
    if (index === -1) {
      throw new StatementFormatError(
        `Missing a "${column}" column. Expected headers like: ${HEADERS[column].slice(0, 3).join(", ")}`,
      );
    }
    columns[column] = index;
  }

  const rows: StatementRow[] = [];
  const errors: StatementError[] = [];

  for (let i = headerIndex + 1; i < lines.length; i++) {
    const text = lines[i] ?? "";
    if (text.trim() === "") continue;
    const line = i + 1; // 1-based, as shown in spreadsheets and editors
    const fields = splitCsvLine(text, delimiter);

    const occurredOn = parseStatementDate(fields[columns.date] ?? "");
    const description = (fields[columns.description] ?? "").replace(/\s+/g, " ").slice(0, 140);
    const amount = parseSignedAmount(fields[columns.amount] ?? "");

    if (!occurredOn) errors.push({ line, message: `Invalid date "${fields[columns.date] ?? ""}"` });
    else if (!description) errors.push({ line, message: "Missing description" });
    else if (amount === null || amount === 0) {
      errors.push({ line, message: `Invalid amount "${fields[columns.amount] ?? ""}"` });
    } else {
      rows.push({
        line,
        occurredOn,
        description,
        kind: amount < 0 ? "expense" : "income",
        amountCents: Math.abs(amount),
      });
    }
  }

  return { rows, errors };
}
