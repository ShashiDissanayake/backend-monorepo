import fp from "fastify-plugin";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";

export default fp(
  async (app) => {
    // Security headers. CSP is off: this API returns JSON, and CSP would
    // also block the inline scripts that Swagger UI needs.
    await app.register(helmet, { contentSecurityPolicy: false });

    // Default for every route: 100 requests per minute per IP
    await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
  },
  { name: "security" }
);