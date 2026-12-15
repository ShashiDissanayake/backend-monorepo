// Preloaded by bunfig.toml before every `bun test` run.
// Tests TRUNCATE tables, so this file refuses to continue unless the
// database is a *_test one. Bun sets NODE_ENV=test and loads .env.test
// on top of .env.
import { join } from "node:path";
import { afterAll } from "bun:test";
import { assertTestDatabase } from "./guard.js";

// 1. Check the raw environment BEFORE any app module (and DB client) is loaded
assertTestDatabase(process.env.DATABASE_URL, "process.env.DATABASE_URL");

// 2. Check the value the app actually uses
const { env } = await import("../src/config/env.js");
assertTestDatabase(env.DATABASE_URL, "env.DATABASE_URL");

// 3. Ask the server which database we are really connected to
const { client, db } = await import("../src/db/client.js");
const [row] = (await client`SELECT current_database() AS name`) as { name: string }[];
assertTestDatabase(`postgres:///${row?.name ?? ""}`, "current_database()");
console.log(`[test setup] connected to database: ${row!.name}`);

// 4. Bring the schema up to date with the same migrations as production
const { migrate } = await import("drizzle-orm/bun-sql/migrator");
await migrate(db, { migrationsFolder: join(import.meta.dir, "../drizzle") });

// Global hook (defined in a preload): runs once after ALL test files
afterAll(async () => {
  await client.close();
});
