import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import configPlugin from "./plugins/config.js";
import errorHandler from "./plugins/error-handler.js";
import responseTime from "./plugins/response-time.js";
import scopedPlugin from "./plugins/scoped.js";
import tourRoutes from "./routes/tours.js";
import lifecycleRoutes from "./routes/lifecycle.js";
import vendorRoutes from "./routes/vendor.js";

const isDev = process.env.NODE_ENV !== "production";

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
    // Pretty logs in dev, raw JSON in production (for log tools)
    transport: isDev ? { target: "pino-pretty" } : undefined,
  },
});

// 1. Core plugins
await app.register(configPlugin);
await app.register(errorHandler);
await app.register(responseTime);
await app.register(cors, {
  origin: ["http://localhost:5173"], // the front-end dev server
  methods: ["GET", "POST", "PATCH", "DELETE"],
});

// 2. API docs (must be registered BEFORE routes)
await app.register(swagger, {
  openapi: { info: { title: "Tour API", version: "0.1.0" } },
});
await app.register(swaggerUi, { routePrefix: "/docs" });

// 3. Routes
await app.register(tourRoutes, { prefix: "/tours" });
await app.register(scopedPlugin, { prefix: "/scoped" });
await app.register(lifecycleRoutes, { prefix: "/lifecycle" });
await app.register(vendorRoutes, { prefix: "/vendor" });

app.get("/health", async () => ({
  status: "ok",
  app: app.config.appName,
  version: app.config.version,
}));

app.get("/outside", async () => ({ hasSecret: app.hasDecorator("secret") }));

// 4. Start (always last)
try {
  await app.listen({ port: 3000 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}