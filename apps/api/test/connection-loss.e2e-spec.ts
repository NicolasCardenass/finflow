import type { INestApplication } from "@nestjs/common";
import { sql } from "drizzle-orm";
import pg from "pg";
import request from "supertest";
import type { Database } from "../src/database/client.js";
import { DATABASE } from "../src/database/database.module.js";
import { createTestApp, registerUser } from "./support/test-app.js";
import {
  createTestDatabase,
  TEST_DATABASE_URL,
  type TestDatabase,
} from "./support/test-database.js";

/**
 * A PostgreSQL restart closes every connection. Terminating the backends does
 * the same to the API without needing control of the server process. If the
 * driver's "error" event had no listener, Vitest would report it as unhandled
 * and fail the run (in production it ends the process).
 */
describe.skipIf(!TEST_DATABASE_URL)("Lost database connections (e2e)", () => {
  let database: TestDatabase;
  let app: INestApplication;
  let admin: pg.Client;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    database = await createTestDatabase("connection_loss");
    app = await createTestApp(database.url);
    admin = new pg.Client({ connectionString: TEST_DATABASE_URL });
    await admin.connect();
  });

  afterAll(async () => {
    await admin?.end();
    await app?.close();
    await database?.drop();
  });

  /** Close every connection of the API and wait until the driver has noticed. */
  async function dropConnections(): Promise<number> {
    const { rowCount } = await admin.query(
      "select pg_terminate_backend(pid) from pg_stat_activity where datname = $1",
      [new URL(database.url).pathname.slice(1)],
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    return rowCount ?? 0;
  }

  it("keeps serving after idle connections are closed", async () => {
    const user = await registerUser(app);

    expect(await dropConnections()).toBeGreaterThan(0);

    await http()
      .post("/api/auth/login")
      .send({ email: user.email, password: user.password })
      .expect(200);
  });

  it("fails only the transaction that was running", async () => {
    const db = app.get<Database>(DATABASE);

    await expect(
      db.transaction(async (tx) => {
        await tx.execute(sql`select 1`);
        expect(await dropConnections()).toBeGreaterThan(0);
        await tx.execute(sql`select 1`);
      }),
    ).rejects.toThrow();

    // The broken connection was discarded instead of going back to the pool.
    const user = await registerUser(app);
    await http().get("/api/auth/me").auth(user.accessToken, { type: "bearer" }).expect(200);
  });
});
