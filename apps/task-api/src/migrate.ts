// Applies pending migrations from ./drizzle and exits.
// Used by the one-shot "task-api-migrate" container, where drizzle-kit
// (a devDependency) is not installed. Run with: node dist/migrate.js
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { z } from "zod";

// Same .env handling as src/config/env.ts, but only DATABASE_URL is needed here
// (the migrate container gets no app secrets)
try {
  process.loadEnvFile();
} catch {
  // ignore: variables may come from the environment instead
}

const parsed = z.string().startsWith("postgres://").safeParse(process.env.DATABASE_URL);
if (!parsed.success) {
  console.error("Invalid environment variables:\n  DATABASE_URL: must start with postgres://");
  process.exit(1);
}

// dist/migrate.js and src/migrate.ts both sit one level below the app folder
const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

const client = postgres(parsed.data, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle({ client }), { migrationsFolder });
  console.log("task-api migrations applied");
} catch (err) {
  console.error("task-api migration failed", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
