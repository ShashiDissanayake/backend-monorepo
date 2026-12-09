import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { requestId } from "hono/request-id";
import { responseTime } from "./middleware/response-time.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { tours } from "./routes/tours.js";
import { vendor } from "./routes/vendor.js";
import { onion } from "./routes/onion.js";

const app = new Hono();

// 1. Global middleware: runs for every route, in this order
app.use(requestId()); // adds an X-Request-Id header (like Fastify's reqId)
app.use(logger()); // prints "<-- GET /tours" and "--> GET /tours 200 2ms"
app.use(responseTime);
app.use(
  cors({
    origin: ["http://localhost:5173"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE"],
  })
);

// 2. Routes
app.get("/health", (c) => c.json({ status: "ok", runtime: "bun" }));
app.route("/tours", tours);
app.route("/vendor", vendor);
app.route("/onion", onion);

// 3. Error handling
app.onError(errorHandler);
app.notFound(notFoundHandler);

// 4. Bun reads this default export and starts the server
export default {
  port: 3001,
  fetch: app.fetch,
};