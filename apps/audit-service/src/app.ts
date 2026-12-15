import { Hono } from "hono";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { env } from "./config/env.js";
import { client } from "./db/client.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { webhooks } from "./routes/webhooks.js";
import { events } from "./routes/events.js";

export const app = new Hono();

// Global middleware
app.use(requestId());
if (env.NODE_ENV === "development") {
  app.use(logger()); // request logs only while developing
}
app.use(secureHeaders());

app.onError(errorHandler);
app.notFound(notFoundHandler);

// Routes are CHAINED so their types are kept for the RPC client
const routes = app
  .get("/health", async (c) => {
    try {
      await client`SELECT 1`;
      return c.json({ status: "ok", db: "up" }, 200);
    } catch {
      return c.json({ status: "degraded", db: "down" }, 503);
    }
  })
  .route("/webhooks", webhooks)
  .route("/events", events);

export type AppType = typeof routes;
