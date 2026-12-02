import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp, registerUser } from "./support/test-app.js";
import {
  createTestDatabase,
  TEST_DATABASE_URL,
  type TestDatabase,
} from "./support/test-database.js";

type Category = { id: string; name: string; kind: string };
type Row = { line: number; description: string; duplicate: boolean; category: Category | null };

const STATEMENT = [
  "Data;Descrição;Valor",
  "01/11/2026;Salário ACME;5.000,00",
  "03/11/2026;Supermercado Bom Preço;-245,90",
  "04/11/2026;Padaria;-18,50",
  "04/11/2026;Padaria;-18,50",
  "31/11/2026;Typo;-10,00",
].join("\n");

describe.skipIf(!TEST_DATABASE_URL)("Imports (e2e)", () => {
  let database: TestDatabase;
  let app: INestApplication;
  let token: string;
  let accountId: string;
  let groceries: Category;
  const http = () => request(app.getHttpServer());
  const auth = (req: request.Test, accessToken = token) =>
    req.set("Authorization", `Bearer ${accessToken}`);
  const importStatement = (body: Record<string, unknown>) =>
    auth(http().post("/api/imports/statement")).send({ accountId, ...body });

  beforeAll(async () => {
    database = await createTestDatabase("imports");
    app = await createTestApp(database.url);
    token = (await registerUser(app)).accessToken;
    accountId = (
      await auth(http().post("/api/accounts")).send({ name: "Checking", type: "checking" })
    ).body.id;
    const categories: Category[] = (await auth(http().get("/api/categories"))).body;
    groceries = categories.find((category) => category.name === "Groceries")!;

    // An earlier transaction teaches the importer that this store is "Groceries".
    await auth(http().post("/api/transactions")).send({
      accountId,
      kind: "expense",
      amountCents: 10_000,
      description: "supermercado bom preço",
      occurredOn: "2026-10-03",
      categoryId: groceries.id,
    });
  });

  afterAll(async () => {
    await app?.close();
    await database?.drop();
  });

  it("previews rows without saving anything", async () => {
    const response = await importStatement({ csv: STATEMENT }).expect(200);

    expect(response.body).toMatchObject({ dryRun: true, imported: 0, duplicates: 1 });
    expect(response.body.errors).toEqual([{ line: 6, message: 'Invalid date "31/11/2026"' }]);
    const rows: Row[] = response.body.rows;
    expect(rows.map((row) => [row.line, row.duplicate])).toEqual([
      [2, false],
      [3, false],
      [4, false],
      [5, true], // same line twice in the file
    ]);
    expect(rows[1]!.category).toMatchObject({ id: groceries.id, name: "Groceries" });
    expect(rows[0]!.category).toBeNull();

    const list = await auth(http().get("/api/transactions"));
    expect(list.body.total).toBe(1);
  });

  it("imports the new rows and skips them on a second import", async () => {
    const first = await importStatement({ csv: STATEMENT, dryRun: false }).expect(200);
    expect(first.body).toMatchObject({ dryRun: false, imported: 3, duplicates: 1 });

    const list = await auth(http().get("/api/transactions?search=Supermercado&from=2026-11-01"));
    expect(list.body.items[0]).toMatchObject({
      amountCents: 24_590,
      kind: "expense",
      category: { id: groceries.id },
      notes: "Imported from statement (line 3)",
    });

    const again = await importStatement({ csv: STATEMENT, dryRun: false }).expect(200);
    expect(again.body).toMatchObject({ imported: 0, duplicates: 4 });
  });

  it("accepts large statements", async () => {
    const lines = Array.from(
      { length: 3000 },
      (_, i) => `2026-09-${String((i % 28) + 1).padStart(2, "0")};Coffee ${i};-4,50`,
    );
    const response = await importStatement({
      csv: ["date;description;amount", ...lines].join("\n"),
    });
    expect(response.status).toBe(200);
    expect(response.body.rows).toHaveLength(3000);
  });

  it("rejects files without the required columns", async () => {
    const response = await importStatement({ csv: "foo;bar\n1;2" }).expect(400);
    expect(response.body.message).toMatch(/Missing a "date" column/);
  });

  it("validates the body and the account", async () => {
    await importStatement({ csv: "" }).expect(400);
    await importStatement({
      accountId: "00000000-0000-4000-8000-000000000000",
      csv: STATEMENT,
    }).expect(400);

    const other = await registerUser(app);
    await auth(http().post("/api/imports/statement"), other.accessToken)
      .send({ accountId, csv: STATEMENT })
      .expect(400);
  });

  it("requires authentication", async () => {
    await http().post("/api/imports/statement").send({ accountId, csv: STATEMENT }).expect(401);
  });
});
