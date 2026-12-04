import type { FastifyInstance } from "fastify";
import { AppError } from "../errors.js";

// Tell TypeScript that requests can carry a "user"
declare module "fastify" {
  interface FastifyRequest {
    user: { id: string; role: "vendor" } | null;
  }
}

// Fake key store for learning. Real apps use JWT (Phase 4).
const API_KEYS: Record<string, string> = {
  "vendor-key-123": "V-001",
};

export default async function vendorRoutes(app: FastifyInstance) {
  // Add a "user" property to every request in this plugin (starts as null)
  app.decorateRequest("user", null);

  // Auth check: runs before body parsing, only for /vendor routes
  app.addHook("onRequest", async (request) => {
    const key = request.headers["x-api-key"];
    const vendorId = typeof key === "string" ? API_KEYS[key] : undefined;

    if (!vendorId) {
      // The central error handler turns this into an RFC 7807 response
      throw new AppError(401, "Missing or invalid x-api-key header");
    }

    request.user = { id: vendorId, role: "vendor" };
  });

  app.get("/me", async (request) => {
    return { vendor: request.user };
  });
}