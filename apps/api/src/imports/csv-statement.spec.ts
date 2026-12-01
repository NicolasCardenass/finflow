import { describe, expect, it } from "vitest";
import {
  parseSignedAmount,
  parseStatement,
  parseStatementDate,
  splitCsvLine,
  StatementFormatError,
} from "./csv-statement.js";

describe("splitCsvLine", () => {
  it("handles quotes, escaped quotes and delimiters inside quotes", () => {
    expect(splitCsvLine('05/11/2026;"Padaria; café";"Say ""hi""";-12,50', ";")).toEqual([
      "05/11/2026",
      "Padaria; café",
      'Say "hi"',
      "-12,50",
    ]);
  });
});

describe("parseStatementDate", () => {
  it("accepts Brazilian and ISO dates", () => {
    expect(parseStatementDate("5/11/2026")).toBe("2026-11-05");
    expect(parseStatementDate("2026-11-05")).toBe("2026-11-05");
  });

  it("rejects impossible or unknown formats", () => {
    expect(parseStatementDate("31/02/2026")).toBeNull();
    expect(parseStatementDate("11-05-2026")).toBeNull();
  });
});

describe("parseSignedAmount", () => {
  it.each([
    ["-1.234,56", -123456],
    ["1.234,56", 123456],
    ["R$ 12,00", 1200],
    ["-45.90", -4590],
    ["(10,00)", -1000],
    ["10,00 D", -1000],
    ["10,00 C", 1000],
  ])("parses %s", (text, cents) => {
    expect(parseSignedAmount(text)).toBe(cents);
  });

  it("returns null for text that is not money", () => {
    expect(parseSignedAmount("abc")).toBeNull();
  });
});

describe("parseStatement", () => {
  it("parses a semicolon export with Portuguese headers and a BOM", () => {
    const csv = [
      "\uFEFFData;Descrição;Valor",
      "01/11/2026;Salário ACME;5.000,00",
      "03/11/2026;Supermercado;-245,90",
      "",
    ].join("\r\n");

    expect(parseStatement(csv)).toEqual({
      rows: [
        {
          line: 2,
          occurredOn: "2026-11-01",
          description: "Salário ACME",
          kind: "income",
          amountCents: 500000,
        },
        {
          line: 3,
          occurredOn: "2026-11-03",
          description: "Supermercado",
          kind: "expense",
          amountCents: 24590,
        },
      ],
      errors: [],
    });
  });

  it("parses a comma export with English headers in any order", () => {
    const csv = 'amount,date,description\n-12.5,2026-11-04,"Coffee, beans"\n';
    expect(parseStatement(csv).rows).toEqual([
      {
        line: 2,
        occurredOn: "2026-11-04",
        description: "Coffee, beans",
        kind: "expense",
        amountCents: 1250,
      },
    ]);
  });

  it("reports bad lines with their line numbers and keeps the good ones", () => {
    const csv = [
      "data;historico;valor",
      "32/11/2026;Typo date;-10,00",
      "02/11/2026;;-10,00",
      "02/11/2026;Zero;0,00",
      "02/11/2026;Pix recebido;150,00",
    ].join("\n");

    const result = parseStatement(csv);
    expect(result.rows.map((row) => row.line)).toEqual([5]);
    expect(result.errors).toEqual([
      { line: 2, message: 'Invalid date "32/11/2026"' },
      { line: 3, message: "Missing description" },
      { line: 4, message: 'Invalid amount "0,00"' },
    ]);
  });

  it("rejects files without the required columns", () => {
    expect(() => parseStatement("date;amount\n01/11/2026;10")).toThrow(StatementFormatError);
    expect(() => parseStatement("\n\n")).toThrow("The file is empty");
  });
});
