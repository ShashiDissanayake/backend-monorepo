import { app } from "./app.js";
import { env } from "./config/env.js";

// Only the entry file starts the server; tests import app.ts directly
export default {
  port: env.PORT,
  fetch: app.fetch,
};
