import { z } from "zod";

// Node does not load .env automatically (Bun does), so load it here.
// No .env file (Docker, CI): fall back to real environment variables.
try {
  process.loadEnvFile();
} catch {
  // ignore: variables may come from the environment instead
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  DATABASE_URL: z.string().startsWith("postgres://"),
  JWT_SECRET: z.string().min(32),
  // Audit service (Day 3): where to send signed webhooks, and the shared signing secret
  AUDIT_URL: z.string().startsWith("http").default("http://localhost:3003"),
  WEBHOOK_SECRET: z.string().min(32),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;