import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { db } from "../db/client.js";
import { auditEvents } from "../db/schema.js";
import { TaskEventSchema } from "../schemas/event.js";
import { verifySignature, type WebhookEnv } from "../middleware/verify-signature.js";

export const webhooks = new Hono<WebhookEnv>().post("/task-events", verifySignature, async (c) => {
  // The body was already read as text by verifySignature; parse that exact text
  let json: unknown;
  try {
    json = JSON.parse(c.get("rawBody"));
  } catch {
    throw new HTTPException(400, { message: "Body is not valid JSON" });
  }

  const result = TaskEventSchema.safeParse(json);
  if (!result.success) {
    // cause = ZodError, so errorHandler lists the field errors
    throw new HTTPException(400, { message: "Invalid task event", cause: result.error });
  }
  const event = result.data;

  // Same eventId delivered twice: the UNIQUE constraint skips the insert
  const inserted = await db
    .insert(auditEvents)
    .values({
      eventId: event.eventId,
      type: event.type,
      actorId: event.actorId,
      entityId: event.entityId,
      payload: event.data,
      occurredAt: new Date(event.occurredAt),
    })
    .onConflictDoNothing({ target: auditEvents.eventId })
    .returning();

  const duplicate = inserted.length === 0;
  console.log(`AUDIT ${event.type} entity=${event.entityId} duplicate=${duplicate}`);

  return c.json({ received: true, duplicate }, 202);
});
