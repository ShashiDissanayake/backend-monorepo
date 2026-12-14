import { createHmac, timingSafeEqual } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { env } from "../config/env.js";

export type WebhookEnv = { Variables: { rawBody: string } };

// Reject requests signed more than 5 minutes ago (or in the future): replay protection
const MAX_AGE_SECONDS = 5 * 60;

export const verifySignature = createMiddleware<WebhookEnv>(async (c, next) => {
  const timestamp = c.req.header("x-webhook-timestamp");
  const signature = c.req.header("x-webhook-signature");

  if (!timestamp || !signature) {
    throw new HTTPException(401, { message: "Missing webhook signature" });
  }

  const ts = Number(timestamp);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > MAX_AGE_SECONDS) {
    throw new HTTPException(401, { message: "Webhook timestamp is too old" });
  }

  // Sign the RAW body: re-serialising parsed JSON could change the bytes
  const rawBody = await c.req.text();
  const expected =
    "sha256=" + createHmac("sha256", env.WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest("hex");

  // Constant-time compare; timingSafeEqual throws if lengths differ, so check first
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new HTTPException(401, { message: "Invalid webhook signature" });
  }

  c.set("rawBody", rawBody);
  await next();
});
