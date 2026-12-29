import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearSession, readSession, saveSession } from "@/lib/session";
import { createBudget } from "./budgets/actions";
import { runImport } from "./import/actions";
import { deleteTransaction, saveTransaction } from "./transactions/actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({
  clearSession: vi.fn(),
  readSession: vi.fn(),
  saveSession: vi.fn(),
}));

const ID = "3f0c8c1e-7a51-4a0e-9d3b-0d8f5c6f1a11";
const TOKENS = { accessToken: "new", refreshToken: "next", expiresIn: 900, tokenType: "Bearer" };
const json = (status: number, body: unknown = {}) => Response.json(body, { status });

/** Answers like the API: only the new access token works, and `refresh` is what renewal returns. */
function fakeApi(refresh: () => Response) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const token = new Headers(init.headers).get("authorization")?.replace("Bearer ", "") ?? "none";
    calls.push(`${init.method} ${new URL(url).pathname.replace(ID, ":id")} ${token}`);
    if (url.endsWith("/auth/refresh")) return refresh();
    if (token !== "new") return json(401);
    return init.method === "DELETE" ? new Response(null, { status: 204 }) : json(201);
  });
  return calls;
}

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}
const transaction = () =>
  form({
    kind: "expense",
    amount: "12,50",
    description: "Coffee",
    occurredOn: "2026-12-22",
    accountId: ID,
  });

/** Where an action redirected to, or what it returned. */
const outcome = (action: Promise<unknown>) =>
  action.catch((error: { digest?: string }) => {
    if (!error.digest?.startsWith("NEXT_REDIRECT")) throw error;
    return error.digest.split(";")[2];
  });

const ACTIONS = [
  {
    name: "deleting a transaction",
    request: "DELETE /api/transactions/:id",
    run: () => deleteTransaction(ID),
    success: "/transactions",
  },
  {
    name: "creating a transaction",
    request: "POST /api/transactions",
    run: () => saveTransaction(null, {}, transaction()),
    success: "/transactions",
  },
  {
    name: "importing a statement",
    request: "POST /api/imports/statement",
    run: () => runImport({ accountId: ID, csv: "date,description,amount", dryRun: false }),
    success: { ok: true, result: {} },
  },
  {
    name: "creating a budget",
    request: "POST /api/budgets",
    run: () => createBudget("2026-12", {}, form({ categoryId: ID, limit: "500" })),
    success: { ok: true },
  },
];

describe.each(ACTIONS)("$name with an expired session", ({ request, run, success }) => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(readSession).mockResolvedValue({ refreshToken: "old" });
  });

  it("renews the session once and completes the request", async () => {
    const calls = fakeApi(() => json(200, TOKENS));

    expect(await outcome(run())).toEqual(success);
    expect(calls).toEqual(["POST /api/auth/refresh none", `${request} new`]);
    expect(saveSession).toHaveBeenCalledExactlyOnceWith(TOKENS);
  });

  it("does the same when the API rejects the access token", async () => {
    vi.mocked(readSession).mockResolvedValue({ accessToken: "stale", refreshToken: "old" });
    const calls = fakeApi(() => json(200, TOKENS));

    expect(await outcome(run())).toEqual(success);
    expect(calls).toEqual([`${request} stale`, "POST /api/auth/refresh none", `${request} new`]);
  });

  it("asks for a new sign-in only when the renewal is refused", async () => {
    const calls = fakeApi(() => json(401));

    expect(await outcome(run())).toBe("/login");
    expect(calls).toHaveLength(1);
    expect(clearSession).toHaveBeenCalledOnce();
  });

  it("keeps the session when the API is unavailable", async () => {
    fakeApi(() => json(503));

    // Forms show an error; deleting has none to show and rejects.
    expect(await outcome(run()).catch(() => "failed")).not.toBe("/login");
    expect(clearSession).not.toHaveBeenCalled();
  });
});
