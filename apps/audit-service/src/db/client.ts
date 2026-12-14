import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { env } from "../config/env.js";
import * as schema from "./schema.js";

// Bun's built-in PostgreSQL driver (pooled), no extra package needed at runtime
export const client = new SQL(env.DATABASE_URL);
export const db = drizzle({ client, schema });
