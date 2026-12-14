import { z } from "zod";

// Every environment variable the app needs, validated at startup
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  VENDOR_API_KEY: z.string().min(8),
});

const parsed = EnvSchema.safeParse(process.env);

// Fail fast: a missing secret should stop the server at startup,
// not crash a random request later
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;