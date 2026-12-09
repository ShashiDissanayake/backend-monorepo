import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";

type Vendor = { id: string; role: "vendor" };

// Typed request-scoped variables (Fastify: decorateRequest)
type Env = { Variables: { vendor: Vendor } };

// Fake key store for learning. Real apps use JWT (Phase 4).
const API_KEYS: Record<string, string> = {
  "vendor-key-123": "V-001",
};

// Equivalent of Fastify's onRequest auth hook
const requireApiKey = createMiddleware<Env>(async (c, next) => {
  const vendorId = API_KEYS[c.req.header("x-api-key") ?? ""];
  if (!vendorId) {
    throw new HTTPException(401, { message: "Missing or invalid x-api-key header" });
  }
  c.set("vendor", { id: vendorId, role: "vendor" });
  await next();
});

// .use() on this sub-app only affects its own routes (like encapsulation)
export const vendor = new Hono<Env>()
  .use(requireApiKey)
  .get("/me", (c) => c.json({ vendor: c.get("vendor") }));