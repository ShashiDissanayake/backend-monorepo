# Backend Learning Monorepo

My backend learning monorepo from my internship at **Code3X** (Rentzee project). It follows the **Backend Engineering Intern Roadmap**:
- Node.js/Fastify and Bun/Hono
- TypeScript and Web Standards
- schema validation
- async architecture

Each phase lives in its own app. Phase 4 is the capstone: the **Task Management & Event Log System**.

**Learning period:** 23 Nov 2026 to 15 Dec 2026

## Contents

- [Roadmap](#roadmap)
- [Repository layout](#repository-layout)
- [Prerequisites](#prerequisites)
- [Phase 1: Runtimes & modern TypeScript](#phase-1-runtimes--modern-typescript)
- [Phase 2: Fastify on Node](#phase-2-fastify-on-node)
- [Phase 3: Hono on Bun](#phase-3-hono-on-bun)
- [Phase 4: Capstone, Task Management & Event Log System](#phase-4-capstone-task-management--event-log-system)
- [Debugging log](#debugging-log)
- [Next steps and known limitations](#next-steps-and-known-limitations)
- [Notes](#notes)

## Roadmap

| Phase | Topic | Apps | Status | Completed |
|---|---|---|---|---|
| 1 | Runtimes & modern TypeScript | `packages/shared`, `apps/weather-cli` | ✅ Done | by 1 Dec 2026 |
| 2 | Fastify on Node | `apps/fastify-api` | ✅ Done | 4 Dec 2026 |
| 3 | Hono on Bun | `apps/hono-api` | ✅ Done | 9 Dec 2026 (merged 14 Dec) |
| 4 | Capstone: Task Management & Event Log System | `apps/task-api`, `apps/audit-service` | ✅ Done | 15 Dec 2026 |

## Repository layout

```
backend-monorepo/
├── apps/
│   ├── weather-cli/     Phase 1: weather CLI (Open-Meteo, Node or Bun)
│   ├── fastify-api/     Phase 2: Tour API on Fastify + Node (:3000)
│   ├── hono-api/        Phase 3: the same Tour API on Hono + Bun (:3001)
│   ├── task-api/        Phase 4: tasks + auth, Fastify + Node (:3002)
│   └── audit-service/   Phase 4: signed webhooks + event log, Hono + Bun (:3003)
├── packages/
│   └── shared/          Phase 1: @repo/shared (fetchValidated<T>, ApiResponse<T>)
├── docker/db-init/      Phase 4: SQL that creates the databases on a fresh volume
├── compose.yaml         Phase 4: PostgreSQL + the "app" profile
├── tsconfig.base.json   shared strict TypeScript settings
└── pnpm-workspace.yaml
```

## Prerequisites

- Node 24
- pnpm 12
- Bun 1.4
- Docker Desktop (Phase 4 only)

Then install everything once:

```bat
pnpm install
pnpm typecheck   :: tsc --noEmit in every package
pnpm test        :: bun test in every package that has tests
```

---

## Phase 1: Runtimes & modern TypeScript

**Goal:** understand how Node and Bun run JavaScript, write strict TypeScript, and use async code correctly.

**What I built**

- **`apps/weather-cli`:** looks up one or more cities with the Open-Meteo geocoding and forecast APIs. It prints a table, or JSON with `--json`. It uses `Promise.allSettled`, so a failing city doesn't hide the others.
- **`packages/shared` (`@repo/shared`):**
  - `fetchValidated<T>()` fetches a URL and validates the response with a Zod schema;
  - `ApiResponse<T>` is a generic discriminated-union response type.
- **The pnpm monorepo itself:** a workspace, plus a shared `tsconfig.base.json`.

**Key concepts learned**

| Area | Concepts |
|---|---|
| Runtimes | Event loop, non-blocking I/O, V8 (Node) vs JavaScriptCore (Bun) |
| TypeScript | Strict null checks, generics (`ApiResponse<T>`), discriminated unions, typing a request context |
| Zod | `safeParse` vs `parse`, `z.infer` to derive types from schemas |
| Tooling | Bun and tsx strip types but **don't type-check**, so `tsc --noEmit` (`pnpm typecheck`) is required. `NodeNext` needs `.js` extensions in relative imports |
| Async | `Promise.all` for parallel work, error propagation, the missing-`await` bug, `Promise.all` vs `Promise.allSettled` |

**How to run it**

```bat
pnpm weather Colombo Kandy                              :: Bun (root script, runs start:bun)
pnpm weather Colombo Kandy --json
pnpm --filter weather-cli start:node Colombo Kandy      :: Node via tsx
```

**Results and notes**

| Experiment | Result |
|---|---|
| ESM execution order | Node `1 → 5 → 3 → 4 → 2`, Bun `1 → 5 → 4 → 3 → 2` |
| Blocking the event loop | A 10 ms timeout fired after about 2000 ms |
| Startup time | tsx 472 ms vs Bun 47 ms |
| Parallel vs sequential | `Promise.all` 0.7 s vs sequential 1.5 s |
| Weather CLI, Node vs Bun | Both about 1.7 s: the network dominates, not the runtime |

---

## Phase 2: Fastify on Node

**Goal:** build a production-style REST API with Fastify: plugins, hooks, schema validation, docs and consistent errors.

**What I built**

`apps/fastify-api` is a **Tour API** on port **3000**. It has:
- tour CRUD (`/tours`) backed by an in-memory repository;
- a vendor route with auth (`/vendor`);
- demo routes for encapsulation (`/scoped`, `/outside`) and lifecycle hooks (`/lifecycle`);
- Swagger UI at `/docs`;
- RFC 7807 error responses.

**Key concepts learned**

| Area | Concepts |
|---|---|
| Plugins | Encapsulation: a child sees its parent's decorators, a parent doesn't see its child's. `fastify-plugin` skips encapsulation and ignores `prefix` |
| Lifecycle hooks | The order was confirmed in `/lifecycle`: `onRequest → preParsing → preValidation → preHandler → handler → preSerialization → onSend → onResponse`. Auth goes in `onRequest`; checks that need the body go in `preHandler` |
| Validation | TypeBox + type provider. **Response schemas filter fields**, so `internalNote` never leaks. `coerceTypes` is on by default, `allErrors` off |
| CORS | `@fastify/cors`. CORS protects browser users, not the server |
| Docs | `@fastify/swagger` + `@fastify/swagger-ui` at `/docs`. Register them **before** the routes |
| Errors | A central error handler returns RFC 7807 problem details. Details of 500 errors are hidden from clients |
| Structure | pino logging with `reqId` (pino-pretty in dev), repository pattern, a `nextId` counter so ids are never reused after a delete |

**How to run it**

```bat
pnpm api     :: root script, runs: tsx watch src/server.ts on http://localhost:3000
```

Then open `http://localhost:3000/docs`.

---

## Phase 3: Hono on Bun

**Goal:** rebuild the same API with Hono on Bun, using Web Standard APIs, and compare it with Fastify.

**What I built**

`apps/hono-api` is the same Tour API on port **3001** (`PORT` in `.env`). It has:
- `/tours`, `/vendor`, an `/onion` middleware demo, and `/health`;
- Zod validation;
- RFC 7807 errors;
- 13 `bun test` tests;
- a type-safe RPC client demo (`src/client-demo.ts`, run with `demo:rpc`).

**Key concepts learned**

| Area | Concepts |
|---|---|
| Hono basics | The context `c`, `app.onError` / `app.notFound`, `HTTPException`, typed context variables for auth |
| Middleware | The onion model: order `1 → 2 → 3 → 4 → 5`, and the "after" parts still run when the handler throws |
| Validation | `@hono/zod-validator`, which needs explicit `z.coerce` and reports all errors at once. Responses are filtered manually with Zod `parse` (`toPublic`) |
| Web Standards | `app.fetch(new Request(...))`. Always build responses with `c.json()` / `c.body()`: a raw `new Response()` dropped the `X-Request-Id` header set by middleware |
| Bun tooling | `.env` auto-loading with Zod fail-fast validation, `bun test` via `app.request()` with no server running, the `hc` RPC client |

**How to run it**

```bat
copy apps\hono-api\.env.example apps\hono-api\.env
pnpm hono                          :: root script, runs: bun run --hot src/index.ts
pnpm --filter hono-api test
pnpm --filter hono-api demo:rpc    :: hc RPC client demo; needs `pnpm hono` running first
```

**Results: Fastify vs Hono benchmark**

The benchmark ran `autocannon -c 100 -d 10` against `/tours`, with logging off and one run each.

| | Fastify / Node | Hono / Bun |
|---|---|---|
| Avg throughput | 19,836 req/s | 25,631 req/s (**+29%**; median +19%) |
| p99 latency | 22 ms | 11 ms |

Most of the gain comes from Bun's HTTP server, not from Hono itself.

---

## Phase 4: Capstone, Task Management & Event Log System

**Goal:** combine everything into two cooperating services with a real database, auth, signed service-to-service calls, tests and Docker.

**What I built**

| Service | What it does |
|---|---|
| **task-api** (`apps/task-api`) | A REST API for user accounts and personal tasks. It hashes passwords, issues JWTs, and sends a signed webhook to the audit service whenever a task is created, updated or deleted |
| **audit-service** (`apps/audit-service`) | Receives those webhooks, checks their signature, and stores each event once in an append-only log. Users read their own events with the same JWT they got from task-api |

### Architecture

```mermaid
flowchart LR
    client([Client])
    subgraph compose["Docker Compose"]
        api["task-api<br/>Fastify / Node 24<br/>:3002"]
        audit["audit-service<br/>Hono / Bun<br/>:3003"]
        db[("PostgreSQL 17<br/>service: db<br/>host port 5433")]
    end

    client -- "REST + Bearer JWT" --> api
    client -- "GET /events + Bearer JWT" --> audit
    api -- "signed webhook<br/>POST /webhooks/task-events<br/>(HMAC-SHA256)" --> audit
    api -- "database: tasks" --> db
    audit -- "database: audit" --> db
```

Each service owns its own database (`tasks` and `audit`) and its own Drizzle migrations (`apps/*/drizzle`).

### Tech stack

| | task-api | audit-service |
|---|---|---|
| Runtime | Node 24 (dev: `tsx watch`) | Bun 1.4 |
| Framework | Fastify 5 | Hono 5 |
| Validation | TypeBox (+ Zod for env) | Zod 4 |
| Database | PostgreSQL 17, Drizzle ORM, `postgres` driver | PostgreSQL 17, Drizzle ORM, `Bun.SQL` |
| Auth | `@fastify/jwt`, `@node-rs/argon2` | `hono/jwt` (verifies task-api tokens) |
| API docs | `@fastify/swagger` + Swagger UI | none |

Both services also use TypeScript 7 and `bun test`, and Docker Compose runs the database and the production images. The database is published on host port **5433**, not 5432, because a PostgreSQL service installed on Windows often already uses 5432.

### Setup from a fresh clone

**1. Create the env files** (all `.env*` files are gitignored, and the examples contain placeholders only):

```bat
copy .env.example .env
copy apps\task-api\.env.example apps\task-api\.env
copy apps\task-api\.env.test.example apps\task-api\.env.test
copy apps\audit-service\.env.example apps\audit-service\.env
copy apps\audit-service\.env.test.example apps\audit-service\.env.test
```

**2. Fill in the values.**

- In the four app files, set `DATABASE_URL` to the credentials from `compose.yaml` (user `capstone`, password `capstone_dev_pw`, `localhost:5433`). Keep each file's database name: `tasks`, `tasks_test`, `audit` or `audit_test`.
- Generate each secret (64 hex characters):

  ```bat
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

> **`JWT_SECRET` and `WEBHOOK_SECRET` must be identical in every file.** That means the root `.env`, both app `.env` files and both `.env.test` files.
> - task-api signs tokens with `JWT_SECRET`, and audit-service verifies them with the same secret.
> - task-api signs webhooks with `WEBHOOK_SECRET`, and audit-service checks them with it.
>
> Each secret must be at least 32 characters.

**3. Start the database:**

```bat
docker compose up -d
```

On a **fresh volume**, the database is set up automatically:
- `POSTGRES_DB` creates `tasks`;
- [docker/db-init/01-create-audit-db.sql](docker/db-init/01-create-audit-db.sql) creates `audit`, `tasks_test` and `audit_test`.

That script runs only when the volume is first created. **Only if your volume already existed** before the test databases were added to it, create them yourself:

```bat
docker exec capstone-postgres psql -U capstone -d tasks -c "CREATE DATABASE tasks_test"
docker exec capstone-postgres psql -U capstone -d tasks -c "CREATE DATABASE audit_test"
```

**4. Apply the migrations** to the dev databases. The tests migrate their own databases.

```bat
pnpm --filter task-api db:migrate
pnpm --filter audit-service db:migrate
```

### Running in dev mode

The database runs in Docker and the apps run on your machine:

```bat
docker compose up -d        :: only the db service starts
pnpm task-api               :: http://localhost:3002 (tsx watch)
pnpm audit-service          :: http://localhost:3003 (bun --hot)
```

The root scripts are called `task-api` and `audit-service` because `pnpm tasks` and `pnpm audit` are built-in pnpm commands.

### Running the full stack in Docker

The app services sit behind the `app` profile. They read `JWT_SECRET` and `WEBHOOK_SECRET` from the root `.env`. One-shot containers (`task-api-migrate`, `audit-migrate`) apply the migrations, and each app starts only after its migration exits successfully.

```bat
docker compose --profile app up -d --build
docker compose --profile app ps
docker compose --profile app logs -f task-api audit-service
```

Stop the dev servers first, because the containers use the same ports (3002 and 3003).

**Stopping:**

```bat
:: stop only the apps, the db keeps running
docker compose --profile app stop task-api audit-service

:: remove all containers, including the db (data stays in the pgdata volume)
docker compose --profile app down
```

Never add `-v` to `down` unless you want to delete the database volume.

### API overview

**task-api (`http://localhost:3002`)**, with Swagger UI at **`/docs`**:

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | none | `{"status":"ok","db":"up"}`, or 503 if the db is down |
| POST | `/auth/register` | none | `{ email, password }` (password 8–128 chars), returns 201 |
| POST | `/auth/login` | none | returns `{ accessToken, tokenType: "Bearer", expiresIn: 900 }` |
| GET | `/auth/me` | Bearer | the current user |
| GET | `/tasks` | Bearer | `?status=todo\|in_progress\|done&limit=20&offset=0` (limit max 100) |
| GET | `/tasks/:id` | Bearer | |
| POST | `/tasks` | Bearer | `{ title, description?, status?, dueDate? }`, returns 201 |
| PATCH | `/tasks/:id` | Bearer | any subset of the create fields |
| DELETE | `/tasks/:id` | Bearer | returns 204 |

Users only ever see their own tasks. Send the token as `Authorization: Bearer <accessToken>`. Errors are returned as `application/problem+json`.

**audit-service (`http://localhost:3003`):**

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/health` | none | same shape as task-api |
| POST | `/webhooks/task-events` | HMAC signature | called by task-api only, returns 202 `{ received, duplicate }` |
| GET | `/events` | Bearer (task-api token) | `?type=task.created\|task.updated\|task.deleted&entityId=<uuid>&limit=50` (max 100). Only the caller's own events, newest first |

**Webhook simulator** (`apps/audit-service/scripts/send-webhook.ts`): sends a valid or an attacking webhook to `http://localhost:3003`, so audit-service must be running (`pnpm audit-service`). It signs with `WEBHOOK_SECRET` from `apps/audit-service/.env`.

```bat
pnpm --filter audit-service webhook:sim valid       :: 202, stored
pnpm --filter audit-service webhook:sim unsigned    :: 401, missing signature
pnpm --filter audit-service webhook:sim tampered    :: 401, invalid signature
pnpm --filter audit-service webhook:sim old         :: 401, outside the 5-minute window
pnpm --filter audit-service webhook:sim duplicate   :: same eventId twice, the second is reported as duplicate
```

With no mode, it defaults to `valid`. pnpm passes the extra argument straight to the script; `webhook:sim -- valid` also works.

### Security features

| Feature | Where | Detail |
|---|---|---|
| Password hashing | task-api | **argon2id** (`@node-rs/argon2`). The 128-character maximum keeps huge passwords from tying up the CPU in argon2 |
| Access tokens | task-api | **JWT** (HS256) that expires after **15 minutes** |
| Rate limits | task-api | 100 requests per minute per IP by default, **5 per minute** on `/auth/register` and `/auth/login` |
| Security headers | both | `@fastify/helmet` (CSP off: JSON API + Swagger UI) and `secureHeaders()` |
| Webhook signature | both | HMAC-SHA256 over `"<timestamp>.<raw body>"`, in the `x-webhook-timestamp` and `x-webhook-signature` headers. Verified on the raw body, before JSON parsing |
| Replay window | audit-service | Webhooks with a timestamp more than **5 minutes** from the server's clock are rejected |
| Constant-time compare | audit-service | `crypto.timingSafeEqual`, after a length check |
| Idempotent events | audit-service | A UNIQUE `eventId` plus `onConflictDoNothing`: a redelivered event is stored once, and the response reports `duplicate: true` |
| Secrets | both | Loaded from `.env` and validated with Zod at startup. The Docker images run as non-root and contain no `.env` (`.dockerignore` excludes them); Compose passes the secrets in as environment variables |

### Testing

```bat
pnpm test        :: all packages
pnpm --filter task-api test
pnpm --filter audit-service test
```

The tests are integration tests that run against a real database:
- They use **separate databases**, `tasks_test` and `audit_test`, configured in each app's `.env.test`. Bun loads `.env.test` because `bun test` sets `NODE_ENV=test`.
- The tests empty the tables they use (`TRUNCATE`), so each app's `test/setup.ts` (preloaded via `bunfig.toml`) runs **a guard before anything touches the database**. It checks that the database name ends in `_test` three times:
  - in the raw `process.env.DATABASE_URL`;
  - in the URL the app actually uses after loading its env;
  - in `SELECT current_database()` on the server.
  
  If any check fails, it throws.
- The setup then applies the migrations. In task-api it also warms up the app, the argon2 module and the database pool, so the one-time startup costs don't make the first test time out.
- task-api's tests point `AUDIT_URL` at a port where nothing listens, so they never send webhooks to a real audit service.

---

## Debugging log

| Problem | Cause | Fix |
|---|---|---|
| `Root plugin has already booted` | `register()` was called after `listen()` | Register every plugin and route before `listen()` |
| `/tours` returned "Tour not found" | Routes `"/"` and `"/:id"` were registered without the `/tours` prefix, so `/tours` matched `/:id` | Register the route plugin with `{ prefix: "/tours" }` |
| `EADDRINUSE` | Two servers were running on the same port | Find the process with `netstat -ano \| findstr :PORT`, then end it with `taskkill` |
| Uncommitted `package.json` changes disappeared | `git reset --hard` discards uncommitted work | Commit or stash before a hard reset |
| `git push` failed with 403 | Git used the saved company account | Put the username in the remote URL |
| Types broke in `fastify-api` | Two Fastify versions were installed in the monorepo | Update `fastify-api`'s Fastify packages to match |
| `pnpm tasks` / `pnpm audit` didn't run my scripts | Both are built-in pnpm commands | Name the root scripts `task-api` and `audit-service` |
| `password authentication failed for user "capstone"` | A Windows PostgreSQL service was listening on 5432 | Publish the Docker database on host port **5433** |
| drizzle-kit showed an unhelpful error | drizzle-kit hid the real connection error | A small connection-check script showed it |
| `No inputs were found in config file` (tsc) | The files were outside `src/`, so `include` didn't match them | Fix the folder layout or `include` |
| VS Code showed errors that `pnpm typecheck` didn't | The editor's TS server was stale | Restart the TS server |
| The first test was flaky after code changes | Cold-start costs: transpiling, loading the argon2 native module, opening the first DB connections | A warm-up in the test setup, plus a 15 s default timeout |

---

## Next steps and known limitations

- **Events can be lost.** task-api sends each webhook fire-and-forget after the database write: a failure is logged and the request still succeeds. Events emitted while audit-service is down are lost for good.
  - **Next step:** a **transactional outbox**. Write the event to a table in the same transaction as the task, and let a worker deliver it with retries.
- **Version drift.** `hono-api` uses Hono 4, `audit-service` uses Hono 5, and Fastify versions drifted once too.
  - **Next step:** **pnpm catalogs**, which define each version once for the whole workspace.
- **Duplicated guard.** `test/guard.ts` is the same file in both Phase 4 apps.
  - **Next step:** move it to `packages/shared`.
- **Noisy health checks.** The Docker HEALTHCHECK calls `/health` every 10 seconds, and task-api logs every request at `info` level, so the container logs fill up with `/health` lines.
  - **Next step:** set `logLevel: "silent"` on the `/health` route.
- **Root `.env` is required.** Compose checks the `${VAR:?}` variables for every service, whatever the profile. Without a root `.env`, even the db-only `docker compose up -d` fails.

## Notes

My Phase 1–3 notes (private doc): https://claude.ai/artifact/8Ja2wkUenJAxRtVjqv2VRs
