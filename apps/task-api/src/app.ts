import Fastify from "fastify";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { env } from "./config/env.js";
import { client } from "./db/client.js";
import errorHandler from "./plugins/error-handler.js";
import securityPlugin from "./plugins/security.js";
import authPlugin from "./plugins/auth.js";
import authRoutes from "./routes/auth.js";
import taskRoutes from "./routes/tasks.js";

// Builds the app without starting it, so tests can use app.inject() (Day 4)
export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport: env.NODE_ENV === "development" ? { target: "pino-pretty" } : undefined,
    },
  });

  // 1. Core plugins
  await app.register(errorHandler);
  await app.register(securityPlugin); // helmet + rate limit, before routes
  await app.register(cors, {
    origin: [env.CORS_ORIGIN],
    methods: ["GET", "POST", "PATCH", "DELETE"],
  });
  await app.register(authPlugin); // jwt + app.authenticate

  // 2. API docs (before routes)
  await app.register(swagger, {
    openapi: {
      info: { title: "Task API", version: "0.2.0" },
      // Adds the "Authorize" button to Swagger UI
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  // 3. Routes
  await app.register(authRoutes, { prefix: "/auth" });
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