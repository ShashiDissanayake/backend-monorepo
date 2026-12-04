import type { FastifyInstance } from "fastify";

// Logs every hook so we can see the exact order.
// Registered WITHOUT fp(), so these hooks only run for /lifecycle routes.
export default async function lifecycleRoutes(app: FastifyInstance) {
  app.addHook("onRequest", async (request) => {
    request.log.info("1. onRequest");
  });

  app.addHook("preParsing", async (request, _reply, payload) => {
    request.log.info("2. preParsing");
    return payload; // must return the payload stream
  });

  app.addHook("preValidation", async (request) => {
    request.log.info("3. preValidation");
  });

  app.addHook("preHandler", async (request) => {
    request.log.info("4. preHandler");
  });

  app.addHook("preSerialization", async (request, _reply, payload) => {
    request.log.info("6. preSerialization");
    return payload; // must return the payload object
  });

  app.addHook("onSend", async (request, _reply, payload) => {
    request.log.info("7. onSend");
    return payload; // must return the serialized payload
  });

  app.addHook("onResponse", async (request, reply) => {
    request.log.info(`8. onResponse (${reply.elapsedTime.toFixed(2)} ms)`);
  });

  app.get("/", async (request) => {
    request.log.info("5. HANDLER");
    return { ok: true };
  });

  // Simulates a crash with a sensitive message
  app.get("/boom", async () => {
    throw new Error("DB connection failed: password=secret123");
  });
}