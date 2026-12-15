// Applies pending migrations from ./drizzle and exits.
// Used by the one-shot "audit-migrate" container, where drizzle-kit
// (a devDependency) is not installed. Run with: bun src/migrate.ts
import { join } from "node:path";
import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { z } from "zod";

// Only DATABASE_URL is needed here (the migrate container gets no app secrets).
// Bun loads .env automatically when one exists.
const parsed = z.string().startsWith("postgres://").safeParse(process.env.DATABASE_URL);
if (!parsed.success) {
  console.error("Invalid environment variables:\n  DATABASE_URL: must start with postgres://");
  process.exit(1);
}

const client = new SQL(parsed.data, { max: 1 });
try {
  await migrate(drizzle({ client }), { migrationsFolder: join(import.meta.dir, "../drizzle") });
  console.log("audit-service migrations applied");
} catch (err) {
  console.error("audit-service migration failed", err);
  process.exitCode = 1;
} finally {
  await client.close();
}
