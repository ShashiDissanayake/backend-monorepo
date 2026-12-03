import Fastify from "fastify";
import configPlugin from "./plugins/config.js";
import responseTime from "./plugins/response-time.js";
import scopedPlugin from "./plugins/scoped.js";
import tourRoutes from "./routes/tours.js";
import lifecycleRoutes from "./routes/lifecycle.js";
import vendorRoutes from "./routes/vendor.js";

// 1. Create the instance
const app = Fastify({
  logger: { transport: { target: "pino-pretty" } },
});

// 2. Global plugins (fp)
await app.register(configPlugin);
await app.register(responseTime);

// 3. Route plugins
await app.register(tourRoutes, { prefix: "/tours" });
await app.register(scopedPlugin, { prefix: "/scoped" });
await app.register(lifecycleRoutes, { prefix: "/lifecycle" });
await app.register(vendorRoutes, { prefix: "/vendor" });

// 4. Root-level routes
app.get("/health", async () => ({
  status: "ok",
  app: app.config.appName,
  version: app.config.version,
}));

app.get("/outside", async () => ({
  hasSecret: app.hasDecorator("secret"),
}));

// 5. Start the server (ALWAYS LAST)
try {
  await app.listen({ port: 3000 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}