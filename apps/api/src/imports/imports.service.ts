import type { ImportResultDto, ImportStatementInput, StatementRowDto } from "@finflow/shared";
import {
  BadRequestException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";
import { and, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import type { Database } from "../database/client.js";
import { DATABASE } from "../database/database.module.js";
import { accounts, categories, transactions } from "../database/schema.js";
import { parseStatement, StatementFormatError, type StatementRow } from "./csv-statement.js";

/** Rows match when these fields are equal (descriptions compared case-insensitively). */
const rowKey = (row: Pick<StatementRow, "occurredOn" | "kind" | "amountCents" | "description">) =>
  [row.occurredOn, row.kind, row.amountCents, row.description.toLowerCase()].join("|");

const descriptionKey = (kind: string, description: string) =>
  `${kind}|${description.toLowerCase()}`;

@Injectable()
export class ImportsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * Import a bank statement into one account. Without `dryRun: false` it only
   * previews: rows already recorded are flagged as duplicates and categories
   * are guessed from earlier transactions with the same description.
   */
  async importStatement(
    userId: string,
    input: Required<ImportStatementInput>,
  ): Promise<ImportResultDto> {
    await this.assertAccount(userId, input.accountId);

    let parsed;
    try {
      parsed = parseStatement(input.csv);
    } catch (error) {
      if (error instanceof StatementFormatError) throw new BadRequestException(error.message);
      throw error;
    }

    const [existing, guesses] = await Promise.all([
      this.existingKeys(userId, input.accountId, parsed.rows),
      this.categoryGuesses(userId, parsed.rows),
    ]);

    // Duplicates inside the file count too: the second identical line is skipped.
    const seen = new Set(existing);
    const rows: StatementRowDto[] = parsed.rows.map((row) => {
      const key = rowKey(row);
      const duplicate = seen.has(key);
      seen.add(key);
      return {
        ...row,
        category: guesses.get(descriptionKey(row.kind, row.description)) ?? null,
        duplicate,
      };
    });

    const toImport = rows.filter((row) => !row.duplicate);
    if (!input.dryRun && toImport.length > 0) {
      await this.db.insert(transactions).values(
        toImport.map((row) => ({
          userId,
          accountId: input.accountId,
          categoryId: row.category?.id ?? null,
          kind: row.kind,
          amountCents: row.amountCents,
          description: row.description,
          occurredOn: row.occurredOn,
          notes: `Imported from statement (line ${row.line})`,
        })),
      );
    }

    return {
      dryRun: input.dryRun,
      rows,
      errors: parsed.errors,
      imported: input.dryRun ? 0 : toImport.length,
      duplicates: rows.length - toImport.length,
    };
  }

  private async assertAccount(userId: string, accountId: string): Promise<void> {
    const [account] = await this.db
      .select({ archivedAt: accounts.archivedAt })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.id, accountId)));
    if (!account) throw new BadRequestException("Account not found");
    if (account.archivedAt) {
      throw new UnprocessableEntityException("Archived accounts can't receive new transactions");
    }
  }

  /** Keys of transactions already in the account within the statement's date range. */
  private async existingKeys(
    userId: string,
    accountId: string,
    rows: StatementRow[],
  ): Promise<string[]> {
    if (rows.length === 0) return [];
    const dates = rows.map((row) => row.occurredOn).sort();
    const recorded = await this.db
      .select({
        occurredOn: transactions.occurredOn,
        kind: transactions.kind,
        amountCents: transactions.amountCents,
        description: transactions.description,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.accountId, accountId),
          gte(transactions.occurredOn, dates[0]!),
          lte(transactions.occurredOn, dates.at(-1)!),
        ),
      );
    return recorded.map(rowKey);
  }

  /**
   * For each description in the file, the category of the most recent
   * transaction with the same description and kind.
   */
  private async categoryGuesses(userId: string, rows: StatementRow[]) {
    const guesses = new Map<string, StatementRowDto["category"]>();
    const descriptions = [...new Set(rows.map((row) => row.description.toLowerCase()))];
    if (descriptions.length === 0) return guesses;

    const matches = await this.db
      .select({
        kind: transactions.kind,
        description: sql<string>`lower(${transactions.description})`,
        id: categories.id,
        name: categories.name,
        color: categories.color,
      })
      .from(transactions)
      .innerJoin(categories, eq(categories.id, transactions.categoryId))
      .where(
        and(
          eq(transactions.userId, userId),
          isNotNull(transactions.categoryId),
          inArray(sql`lower(${transactions.description})`, descriptions),
        ),
      )
      .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt));

    for (const match of matches) {
      const key = descriptionKey(match.kind, match.description);
      if (!guesses.has(key))
        guesses.set(key, { id: match.id, name: match.name, color: match.color });
    }
    return guesses;
  }
}
