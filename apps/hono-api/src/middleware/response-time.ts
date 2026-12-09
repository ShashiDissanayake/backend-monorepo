import { createMiddleware } from "hono/factory";

// Onion model: code before next() = request side, after next() = response side
export const responseTime = createMiddleware(async (c, next) => {
  const start = performance.now();
  await next(); // runs the next middleware and the handler
  c.header("X-Response-Time", `${(performance.now() - start).toFixed(2)}ms`);
});