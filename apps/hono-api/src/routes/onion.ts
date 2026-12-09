import { Hono } from "hono";

// Shows the middleware "onion" order in the server terminal
export const onion = new Hono()
  .use(async (_c, next) => {
    console.log("1. outer: before");
    await next();
    console.log("5. outer: after");
  })
  .use(async (_c, next) => {
    console.log("2. inner: before");
    await next();
    console.log("4. inner: after");
  })
  .get("/", (c) => {
    console.log("3. handler");
    return c.json({ ok: true });
  })
  .get("/boom", () => {
    throw new Error("DB connection failed: password=secret123");
  });