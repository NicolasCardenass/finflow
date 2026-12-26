import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_ACCOUNT, type AccountDto } from "@finflow/shared";
import type { INestApplication } from "@nestjs/common";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import request from "supertest";
import {
  createDatabase,
  createPool,
  MIGRATIONS_FOLDER,
  runMigrations,
} from "../src/database/client.js";
import { createTestApp, registerUser } from "./support/test-app.js";
import {
  createTestDatabase,
  TEST_DATABASE_URL,
  type TestDatabase,
} from "./support/test-database.js";

describe.skipIf(!TEST_DATABASE_URL)("Default account at sign-up (e2e)", () => {
  let database: TestDatabase;
  let app: INestApplication;
  let client: pg.Client;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    database = await createTestDatabase("default_account");
    app = await createTestApp(database.url);
    client = new pg.Client({ connectionString: database.url });
    await client.connect();
  });

  afterAll(async () => {
    await client?.end();
    await app?.close();
    await database?.drop();
  });

  it("lets a new user record a transaction right away", async () => {
    const { accessToken } = await registerUser(app);

    const list = await http()
      .get("/api/accounts")
      .auth(accessToken, { type: "bearer" })
      .expect(200);
    const accounts = list.body as AccountDto[];
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      ...DEFAULT_ACCOUNT,
      currency: "BRL",
      balanceCents: 0,
      archived: false,
    });

    await http()
      .post("/api/transactions")
      .auth(accessToken, { type: "bearer" })
      .send({
        accountId: accounts[0]!.id,
        kind: "expense",
        amountCents: 1_500,
        description: "Coffee",
        occurredOn: "2026-12-01",
      })
      .expect(201);
  });

  it("registers nobody when the account can't be created", async () => {
    const credentials = {
      email: "rollback@test.dev",
      name: "Rollback",
      password: "correct-horse-battery",
    };
    await client.query(
      "alter table accounts add constraint reject_new_accounts check (false) not valid",
    );
    try {
      await http().post("/api/auth/register").send(credentials).expect(500);
    } finally {
      await client.query("alter table accounts drop constraint reject_new_accounts");
    }

    const { rows } = await client.query("select 1 from users where email = $1", [
      credentials.email,
    ]);
    expect(rows).toEqual([]);
    // The email is still free, so the person can simply try again.
    await http().post("/api/auth/register").send(credentials).expect(201);
  });
});

describe.skipIf(!TEST_DATABASE_URL)("Default account migration", () => {
  const MIGRATION = "0002_default_accounts";
  let database: TestDatabase;
  let pool: pg.Pool;
  let earlierMigrations: string;

  beforeAll(async () => {
    database = await createTestDatabase("backfill", { migrated: false });
    pool = createPool(database.url);

    // A copy of the migrations that ends just before the one under test.
    earlierMigrations = await mkdtemp(join(tmpdir(), "finflow-migrations-"));
    await cp(MIGRATIONS_FOLDER, earlierMigrations, { recursive: true });
    const journalPath = join(earlierMigrations, "meta", "_journal.json");
    const journal = JSON.parse(await readFile(journalPath, "utf8")) as {
      entries: { tag: string }[];
    };
    const index = journal.entries.findIndex((entry) => entry.tag === MIGRATION);
    expect(index).toBeGreaterThan(0);
    journal.entries = journal.entries.slice(0, index);
    await writeFile(journalPath, JSON.stringify(journal));
  });

  afterAll(async () => {
    await pool?.end();
    await database?.drop();
    if (earlierMigrations) await rm(earlierMigrations, { recursive: true });
  });

  it("gives an account only to existing users who have none", async () => {
    const db = createDatabase(pool);
    await migrate(db, { migrationsFolder: earlierMigrations });
    await pool.query(
      `insert into users (email, name, password_hash) values
         ('none@test.dev', 'None', 'x'), ('own@test.dev', 'Own', 'x'),
         ('archived@test.dev', 'Archived', 'x')`,
    );
    await pool.query(
      `insert into accounts (user_id, name, type, archived_at)
       select id, 'Wallet', 'cash', case when name = 'Archived' then now() end
       from users where name <> 'None'`,
    );

    await runMigrations(db);

    const { rows } = await pool.query(
      `select users.name as owner, accounts.name, type, currency
       from users left join accounts on accounts.user_id = users.id order by owner`,
    );
    expect(rows).toEqual([
      { owner: "Archived", name: "Wallet", type: "cash", currency: "BRL" },
      { owner: "None", ...DEFAULT_ACCOUNT, currency: "BRL" },
      { owner: "Own", name: "Wallet", type: "cash", currency: "BRL" },
    ]);
  });
});
