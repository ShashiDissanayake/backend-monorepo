import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import * as schema from "./schema.js";

// Connection pool: up to 10 open connections, shared by all requests
export const client = postgres(env.DATABASE_URL, { max: 10 });

export const db = drizzle({ client, schema });