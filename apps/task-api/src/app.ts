import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { env } from "./config/env.js";
import { client } from "./db/client.js";
import errorHandler from "./plugins/error-handler.js";
import taskRoutes from "./routes/tasks.js";

// Builds the app without starting it, so tests can use app.inject() (Day 4)
export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport: env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
    },
  });

  await app.register(errorHandler);
  await app.register(cors, {
    origin: [env.CORS_ORIGIN],
    methods: ["GET", "POST", "PATCH", "DELETE"],
  });

  // Docs before routes
  await app.register(swagger, {
    openapi: { info: { title: "Task API", version: "0.1.0" } },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  await app.register(taskRoutes, { prefix: "/tasks" });

  // Health check that also checks the database
  app.get("/health", async (_request, reply) => {
    try {
      await client`SELECT 1`;
      return { status: "ok", db: "up" };
    } catch {
      return reply.code(503).send({ status: "degraded", db: "down" });
    }
  });

  // Close the connection pool when the app shuts down
  app.addHook("onClose", async () => {
    await client.end();
  });

  return app;
}