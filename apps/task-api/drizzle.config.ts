import { defineConfig } from "drizzle-kit";

// drizzle-kit runs on Node, so load .env here too
process.loadEnvFile();

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});