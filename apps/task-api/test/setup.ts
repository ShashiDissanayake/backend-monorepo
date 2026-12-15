// Preloaded by bunfig.toml before every `bun test` run.
// Tests TRUNCATE tables, so this file refuses to continue unless the
// database is a *_test one. Bun sets NODE_ENV=test and loads .env.test
// on top of .env; process.loadEnvFile() in src/config/env.ts never
// overrides variables that are already set.
import { join } from "node:path";
import { afterAll } from "bun:test";
import { assertTestDatabase } from "./guard.js";

// 1. Check the raw environment BEFORE any app module (and DB client) is loaded
assertTestDatabase(process.env.DATABASE_URL, "process.env.DATABASE_URL");

// 2. Check the value the app actually uses after its own env loading
const { env } = await import("../src/config/env.js");
assertTestDatabase(env.DATABASE_URL, "env.DATABASE_URL");

// 3. Ask the server which database we are really connected to
const { client } = await import("../src/db/client.js");
const [row] = await client<{ name: string }[]>`SELECT current_database() AS name`;
assertTestDatabase(`postgres:///${row?.name ?? ""}`, "current_database()");
console.log(`[test setup] connected to database: ${row!.name}`);

// 4. Bring the schema up to date with the same migrations as production.
// A separate one-connection client that ignores NOTICEs ("already exists, skipping").
const { default: postgres } = await import("postgres");
const { drizzle } = await import("drizzle-orm/postgres-js");
const { migrate } = await import("drizzle-orm/postgres-js/migrator");
const migrationClient = postgres(env.DATABASE_URL, { max: 1, onnotice: () => {} });
await migrate(drizzle({ client: migrationClient }), { migrationsFolder: join(import.meta.dir, "../drizzle") });
await migrationClient.end();

// Global hook (defined in a preload): runs once after ALL test files
afterAll(async () => {
  const { closeApp } = await import("./helpers.js");
  await closeApp();
});
