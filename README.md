# FinFlow

[![CI](https://github.com/NicolasCardenass/finflow/actions/workflows/ci.yml/badge.svg)](https://github.com/NicolasCardenass/finflow/actions/workflows/ci.yml)

> 🇧🇷 Resumo em português no [final deste arquivo](#resumo-em-português).

**Personal finance manager.** Track accounts, income and expenses, set monthly budgets per category,
import bank statements and see where your money goes — from a REST API, a web dashboard and a
mobile app that share the same validation rules.

The web app covers transactions, budgets, reports and statement import; the mobile app covers
transactions and the month's totals. Creating or editing accounts and categories is only available
through the API for now.

![FinFlow dashboard](docs/web-dashboard.png)

## Highlights

- **One set of rules everywhere:** zod schemas in `packages/shared` validate requests in the API,
  forms in the web app and screens in the mobile app, and generate the request schemas of the
  OpenAPI document.
- **Secure sessions:** short-lived JWT access tokens with rotating refresh tokens. Reusing a refresh
  token revokes every session of the user. The web app keeps tokens in `httpOnly` cookies and the
  mobile app in the device's secure storage.
- **Reports in SQL:** monthly summaries, trends and spending by category are computed by
  PostgreSQL aggregations, not by loading transactions into memory.
- **Safe statement import:** CSV preview with duplicate detection and category suggestions;
  importing the same file twice saves nothing new.
- **Tested and shipped:** unit + end-to-end tests covering 95% of the API's statements, a
  CI pipeline with a Docker smoke test, and a one-command `docker compose up`.

## Architecture

```mermaid
flowchart LR
    subgraph clients [Clients]
        web[Web<br/>Next.js 16 · Server Actions]
        mobile[Mobile<br/>Expo · React Native]
    end
    shared[[packages/shared<br/>zod schemas · money helpers]]
    api[API<br/>NestJS 12 · Drizzle ORM]
    db[(PostgreSQL 16)]

    web -- "REST + JWT (server side)" --> api
    mobile -- "REST + JWT" --> api
    api --> db
    shared -. imported by .-> web
    shared -. imported by .-> mobile
    shared -. imported by .-> api
```

```text
finflow/
├── apps/
│   ├── api/       # NestJS REST API with Drizzle ORM and PostgreSQL
│   ├── web/       # Next.js dashboard
│   └── mobile/    # Expo (React Native) app
└── packages/
    └── shared/    # Zod schemas and helpers shared by every app
```

| Part    | Technologies                                                                  |
| ------- | ----------------------------------------------------------------------------- |
| API     | Node.js, NestJS, Drizzle ORM, PostgreSQL, JWT, OpenAPI                        |
| Web     | Next.js (App Router, Server Actions), React, Tailwind CSS, Recharts           |
| Mobile  | Expo, Expo Router, React Native, Secure Store                                 |
| Shared  | Zod validation schemas, money helpers                                         |
| Tooling | pnpm workspaces, TypeScript, ESLint, Prettier, Vitest, Docker, GitHub Actions |

Money is always stored as **integer cents** to avoid floating-point rounding errors.

## Getting started

### With Docker

The quickest way to run everything is Docker Compose, which starts PostgreSQL, the API and the web
app. Migrations run automatically when the API starts.

```bash
# create .env with a random JWT_SECRET
sed "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env.example > .env
docker compose up --build
docker compose exec api node dist/database/cli.js seed   # optional: demo user and data
```

Then open http://localhost:3000 (web) or http://localhost:3333/api/docs (API docs).

Both images are multi-stage builds that install only the workspace packages they need. They run as
a non-root user and have health checks, and Compose waits for each service to be healthy before
starting the next one.

```mermaid
flowchart LR
    browser([Browser]) -->|:3000| web[web<br/>Next.js]
    phone([Expo app]) -->|:3333| api
    web -->|http://api:3333| api[api<br/>NestJS]
    api --> db[(db<br/>PostgreSQL 16)]
```

### Local development

Requirements: Node.js 22+ and pnpm 10+.

```bash
pnpm install
pnpm --filter @finflow/shared build   # the apps import the compiled package
pnpm test        # run every package's tests
pnpm lint        # lint every package
pnpm typecheck   # type-check every package
```

#### API

Requires a PostgreSQL database. The example configuration expects a local one, with `finflow` as
user, password and database name:

```bash
psql -h localhost -U postgres \
  -c "CREATE ROLE finflow LOGIN PASSWORD 'finflow'" \
  -c "CREATE DATABASE finflow OWNER finflow"
```

To use another database, change `DATABASE_URL` in `apps/api/.env` after creating the file below. The
API and the `db:migrate` and `db:seed` commands all read it, and none of them starts with an empty
`JWT_SECRET`, so the first command fills in a random one:

```bash
sed "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" \
  apps/api/.env.example > apps/api/.env
pnpm --filter @finflow/api build
pnpm --filter @finflow/api db:seed   # apply migrations and create the demo user
pnpm --filter @finflow/api dev       # http://localhost:3333/api/health
```

The demo user is `demo@finflow.dev` / `demo1234`, with three accounts, three months of
transactions and budgets for the current month. Database integration tests run when
`TEST_DATABASE_URL` points to a server where a throwaway database can be created:

```bash
TEST_DATABASE_URL=postgres://postgres@localhost:5432/postgres pnpm --filter @finflow/api test:e2e
```

### Testing

- **Unit tests** (`pnpm --filter @finflow/api test`, `pnpm --filter @finflow/shared test`): pure
  functions, validation schemas, the auth guard, the validation pipe and other helpers.
- **End-to-end tests** (`pnpm --filter @finflow/api test:e2e`): the real NestJS app over HTTP
  against a throwaway PostgreSQL database per test file, covering auth flows, business rules,
  reports and isolation between users.
- **Coverage** (`pnpm --filter @finflow/api test:coverage`): v8 coverage of the unit and end-to-end suites together,
  enforced at 90% of statements, functions and lines and 80% of branches.

**Continuous integration** (`.github/workflows/ci.yml`) runs on pushes to `main` and on pull requests
targeting it:

| Job                               | What it checks                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| Lint, types and unit tests        | Prettier, ESLint, TypeScript and the unit tests of every package                    |
| API end-to-end tests and coverage | Unit + e2e suites against a PostgreSQL service container, with coverage thresholds  |
| Build apps                        | Production builds of the API and web app, and a web export of the mobile app        |
| Docker stack smoke test           | Builds both images, starts the Compose stack, seeds it and signs in through the API |

### API documentation

With the API running, interactive Swagger UI is available at <http://localhost:3333/api/docs>
and the OpenAPI 3.1 document at <http://localhost:3333/api/docs-json>. Request bodies and
almost all query parameters are generated from the same Zod schemas that validate requests, so they
can't drift from the actual validation rules (`kind` on categories and `includeArchived` on
accounts are documented by hand).

![Swagger UI of the FinFlow API](./docs/swagger.png)

### Authentication

| Method | Path                 | Description                                             |
| ------ | -------------------- | ------------------------------------------------------- |
| `POST` | `/api/auth/register` | Create an account and receive a token pair              |
| `POST` | `/api/auth/login`    | Sign in with email and password                         |
| `POST` | `/api/auth/refresh`  | Exchange a refresh token for a new pair (rotation)      |
| `POST` | `/api/auth/logout`   | Revoke a refresh token                                  |
| `GET`  | `/api/auth/me`       | Current user (requires `Authorization: Bearer <token>`) |

Access tokens are short-lived JWTs (15 minutes by default). Refresh tokens are random opaque
values stored only as SHA-256 hashes; each can be used once, and replaying a used one revokes
all of the user's refresh tokens, so every session ends when its current access token expires.
Passwords are hashed with bcrypt. Every route requires an access token unless it is explicitly
marked as public.

### Accounts

| Method   | Path                | Description                                                                        |
| -------- | ------------------- | ---------------------------------------------------------------------------------- |
| `GET`    | `/api/accounts`     | List accounts with their current balance (`?includeArchived=true`)                 |
| `POST`   | `/api/accounts`     | Create an account (`name`, `type`, `currency`, `initialBalanceCents`)              |
| `GET`    | `/api/accounts/:id` | Get one account                                                                    |
| `PATCH`  | `/api/accounts/:id` | Rename, change type or initial balance, archive/unarchive                          |
| `DELETE` | `/api/accounts/:id` | Delete an account without transactions (others answer `409`; archive them instead) |

Balances are computed in the database from the initial balance and the account's transactions.
Every query is scoped to the authenticated user; other users' resources answer `404`.
New users start with one account, "Checking account" (checking, BRL).

### Categories

| Method   | Path                  | Description                                         |
| -------- | --------------------- | --------------------------------------------------- |
| `GET`    | `/api/categories`     | List categories (`?kind=income` or `?kind=expense`) |
| `POST`   | `/api/categories`     | Create a category (`name`, `kind`, `color`)         |
| `GET`    | `/api/categories/:id` | Get one category                                    |
| `PATCH`  | `/api/categories/:id` | Rename or recolor (the kind is fixed)               |
| `DELETE` | `/api/categories/:id` | Delete; its transactions become uncategorized       |

New users start with a default set of income and expense categories.

### Transactions

| Method   | Path                    | Description                         |
| -------- | ----------------------- | ----------------------------------- |
| `GET`    | `/api/transactions`     | Paginated, filtered and sorted list |
| `POST`   | `/api/transactions`     | Record an income or expense         |
| `GET`    | `/api/transactions/:id` | Get one transaction                 |
| `PATCH`  | `/api/transactions/:id` | Update any field                    |
| `DELETE` | `/api/transactions/:id` | Delete a transaction                |

List query parameters: `page`, `pageSize` (max 100), `from` and `to` (`YYYY-MM-DD`),
`accountId`, `categoryId`, `kind`, `search` (description, case-insensitive) and `sort`
(`date_desc`, `date_asc`, `amount_desc`, `amount_asc`). Responses include `total` and
`totalPages`. A transaction's category must match its kind, and archived accounts can't receive
new transactions.

### Budgets

| Method   | Path                  | Description                                                                       |
| -------- | --------------------- | --------------------------------------------------------------------------------- |
| `GET`    | `/api/budgets`        | Budgets of `?month=YYYY-MM` (default: current) with spending                      |
| `GET`    | `/api/budgets/alerts` | Budgets at 80% or more of their limit, worst first                                |
| `POST`   | `/api/budgets`        | Set a monthly limit for an expense category (`categoryId`, `month`, `limitCents`) |
| `PATCH`  | `/api/budgets/:id`    | Change the limit                                                                  |
| `DELETE` | `/api/budgets/:id`    | Remove a budget                                                                   |

Each budget reports `spentCents`, `remainingCents`, `usage` (e.g. `0.85`) and a `status` of `ok`,
`warning` (80% or more) or `exceeded` (over 100%), computed from the month's expenses in one query.

### Reports

| Method | Path                                                | Description                                                  |
| ------ | --------------------------------------------------- | ------------------------------------------------------------ |
| `GET`  | `/api/reports/monthly-summary?month=YYYY-MM`        | Income, expenses, net, savings rate and the previous month   |
| `GET`  | `/api/reports/spending-by-category?from=&to=`       | Expenses per category with share of the total, largest first |
| `GET`  | `/api/reports/monthly-trend?months=6&until=YYYY-MM` | Income, expenses and net per month, without gaps             |

All aggregation happens in PostgreSQL (`SUM ... FILTER`, `GROUP BY`), so reports never load individual
transactions into the API.

#### Statement import

| Method | Path                     | Description                                                      |
| ------ | ------------------------ | ---------------------------------------------------------------- |
| `POST` | `/api/imports/statement` | Preview (`dryRun: true`, default) or import a bank CSV statement |

The importer reads CSV exports from most banks: `;` or `,` delimiters, Portuguese or English
headers, `DD/MM/YYYY` or ISO dates and amounts such as `-1.234,56` or `10,00 D`. A two-step flow
keeps imports safe:

1. **Preview:** each row comes back flagged as a duplicate when the account already has a
   transaction with the same date, kind, amount and description, or when the file repeats an
   earlier line, and with a category guessed from the latest transaction with the same
   description. Bad lines are listed with their line numbers.
2. **Import:** the same request with `dryRun: false` saves the rows that aren't duplicates, so
   importing the same file twice saves nothing new.

### Data model

```mermaid
erDiagram
    users ||--o{ accounts : owns
    users ||--o{ categories : owns
    users ||--o{ transactions : owns
    users ||--o{ budgets : owns
    accounts ||--o{ transactions : "has"
    categories |o--o{ transactions : classifies
    categories ||--o{ budgets : limits
```

Schema changes are made in `apps/api/src/database/schema.ts`; `pnpm --filter @finflow/api
db:generate` writes a new SQL migration to `apps/api/drizzle/`. Constraints live in the database
too: positive amounts, one budget per category and month, case-insensitive unique emails.

## Web app

`apps/web` is a Next.js 16 (App Router) client styled with Tailwind CSS. It talks to the API from
the server only, as a small backend-for-frontend:

- **Sign-in and sign-up** are Server Actions. They validate with the same zod schemas as the API
  (`@finflow/shared`), so field errors match on both sides.
- **Tokens never reach the browser's JavaScript.** The access and refresh tokens are stored in
  `httpOnly`, `SameSite=Lax` cookies (`Secure` in production).
- **Silent refresh:** when the access token has expired, `src/proxy.ts` redirects to
  `/api/session/refresh`, which rotates the token pair and sends the user back to the page they asked
  for. A page load does the same if the API rejects the token. Only paths of the site itself are
  accepted as return targets. Server Actions renew the session themselves and repeat the request, so
  a form can still be saved after the token has expired.
- **Route protection** lives in the same file: signed-out users are sent to `/login` and
  signed-in users skip the auth pages.

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next.js (web)
    participant A as API
    B->>W: POST sign-in form (Server Action)
    W->>A: POST /api/auth/login
    A-->>W: access + refresh tokens
    W-->>B: httpOnly cookies, redirect /dashboard
    B->>W: GET /dashboard
    W->>A: GET /api/auth/me (Bearer token)
    A-->>W: user
    W-->>B: rendered page
```

```bash
cp apps/web/.env.example apps/web/.env.local   # FINFLOW_API_URL=http://localhost:3333/api
pnpm --filter @finflow/web dev                  # http://localhost:3000
```

The **dashboard** shows the selected month at a glance: income, expenses, net and savings rate
compared with the previous month, a six-month income vs expenses chart, spending by category,
budget progress and the latest transactions. Its five API calls run in parallel on the server, so
the page arrives with its data; only the two charts are drawn in the browser.

The **transactions** page filters, sorts and paginates through URL parameters, and transactions
are created, edited and deleted with Server Actions. Amounts can be typed the Brazilian way
(`1.234,56`). On the **budgets** page each expense category gets a monthly limit with live
progress, and limits can be changed inline. **Import** reads a bank CSV in the browser
(falling back to Windows-1252 for older bank exports) and shows a preview with duplicates and
suggested categories before anything is saved.

| Sign-in                             | Dashboard                            | Budgets                          |
| ----------------------------------- | ------------------------------------ | -------------------------------- |
| ![Sign-in page](docs/web-login.png) | ![Dashboard](docs/web-dashboard.png) | ![Budgets](docs/web-budgets.png) |

![Statement import preview](docs/web-import.png)

## Mobile app

`apps/mobile` is an Expo (React Native) app built with Expo Router. It reuses the zod schemas from
`@finflow/shared`, so validation messages match the API and the web app.

- **Session storage:** the refresh token is kept in the device's secure storage (Keychain on iOS,
  Keystore on Android) and the access token only in memory.
- **Automatic renewal:** on a `401` the API client refreshes the token pair once and retries.
  Concurrent requests wait for the same refresh, because the API rotates refresh tokens and treats
  reuse as theft.
- **Protected routes:** `Stack.Protected` shows the sign-in screens to signed-out users and the app
  to signed-in users. The splash screen stays up while the stored session is restored.

```bash
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_API_URL (use your LAN IP on a phone)
pnpm --filter @finflow/mobile start             # scan the QR code with Expo Go
```

For the web preview (`pnpm --filter @finflow/mobile web`), add `http://localhost:8081` to the API's
`CORS_ORIGINS`.

The **transactions** screen shows the month's totals and an infinite list (20 per page) with
pull-to-refresh. **＋ Add** opens a form where the amount and date are typed the Brazilian way
(`1.250,00`, `01/12/2026`). Its category chips follow the selected type, and the list refreshes when
the form is saved.

<p>
  <img src="docs/mobile-sign-in.png" alt="Mobile sign-in screen" width="260" />
  <img src="docs/mobile-transactions.png" alt="Mobile transactions screen" width="260" />
  <img src="docs/mobile-new-transaction.png" alt="Mobile new transaction form" width="260" />
</p>

## License

[MIT](./LICENSE) © Nicolas Cardenas

---

## Resumo em português

**FinFlow** é um gerenciador de finanças pessoais: contas, receitas e despesas, orçamentos mensais
por categoria, relatórios de gastos e importação de extratos bancários em CSV.
Por enquanto, criar ou editar contas e categorias só é possível pela API.

- **Monorepo** com API REST (NestJS 12 + Drizzle ORM + PostgreSQL), painel web (Next.js 16) e
  aplicativo mobile (Expo), que compartilham os mesmos schemas de validação (zod).
- **Autenticação** com JWT de curta duração e refresh tokens rotativos; o web guarda os tokens em
  cookies `httpOnly` e o app no armazenamento seguro do celular.
- **Relatórios** calculados com agregações SQL e **valores em centavos inteiros**, sem erros de
  arredondamento.
- **Importação de extrato** com prévia, detecção de duplicadas e sugestão de categorias.
- **Qualidade:** testes unitários e de ponta a ponta com ~95% de cobertura da API, CI no
  GitHub Actions e `docker compose up` para subir tudo com um comando.

Para rodar: copie `.env.example` para `.env`, defina `JWT_SECRET` (por exemplo, com
`openssl rand -base64 48`) e execute `docker compose up --build`
(detalhes em [Getting started](#getting-started)).
