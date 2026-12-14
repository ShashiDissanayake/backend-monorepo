import { z } from "zod";

// Bun loads .env automatically; validate everything at startup
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3003),
  DATABASE_URL: z.string().startsWith("postgres://"),
  // Shared with task-api: used to verify webhook signatures
  WEBHOOK_SECRET: z.string().min(32),
  // Shared with task-api: used to verify access tokens issued there
  JWT_SECRET: z.string().min(32),
});

const parsed = EnvSchema.safeParse(process.env);

// Fail fast: a missing secret should stop the server at startup
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
