import Fastify from "fastify";
import configPlugin from "./plugins/config.js";
import tourRoutes from "./routes/tours.js";
import scopedPlugin from "./plugins/scoped.js";

const app = Fastify({
  logger: { transport: { target: "pino-pretty" } }, // readable logs in dev
});

await app.register(configPlugin);

app.get("/health", async () => ({
  status: "ok",
  app: app.config.appName,
  version: app.config.version,
}));

await app.register(tourRoutes, { prefix: "/tours" });

await app.register(scopedPlugin, { prefix: "/scoped" });

app.get("/outside", async () => ({ hasSecret: app.hasDecorator("secret") }));

try {
  await app.listen({ port: 3003 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}