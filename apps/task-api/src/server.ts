import { buildApp } from "./app.js";
import { env } from "./config/env.js";

const app = await buildApp();

// Graceful shutdown: stop taking requests, finish open ones, close the DB pool
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    app.log.info({ signal }, "shutting down");
    await app.close();
    process.exit(0);
  });
}

try {
  // 0.0.0.0 so it is reachable from outside a Docker container (Day 5)
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}