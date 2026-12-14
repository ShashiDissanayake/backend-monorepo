import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { env } from "./config/env.js";
import { responseTime } from "./middleware/response-time.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { tours } from "./routes/tours.js";
import { vendor } from "./routes/vendor.js";
import { onion } from "./routes/onion.js";

export const app = new Hono();

// Global middleware
app.use(requestId());
if (env.NODE_ENV === "development") {
  app.use(logger()); // request logs only while developing
}
app.use(responseTime);
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "PATCH", "DELETE"],
  })
);

app.onError(errorHandler);
app.notFound(notFoundHandler);

// Routes are CHAINED so their types are kept for the RPC client (Part D)
const routes = app
  .get("/health", (c) => c.json({ status: "ok", runtime: "bun" }))
  .route("/tours", tours)
  .route("/vendor", vendor)
  .route("/onion", onion);

export type AppType = typeof routes;