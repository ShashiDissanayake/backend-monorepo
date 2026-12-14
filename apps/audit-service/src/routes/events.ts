import { Hono } from "hono";
import { jwt } from "hono/jwt";
import { and, desc, eq } from "drizzle-orm";
import { env } from "../config/env.js";
import { db } from "../db/client.js";
import { auditEvents } from "../db/schema.js";
import { EventQuerySchema } from "../schemas/event.js";
import { validate } from "../lib/validator.js";

// Tokens are issued by task-api with the shared JWT_SECRET
export const events = new Hono()
  .use(jwt({ secret: env.JWT_SECRET, alg: "HS256" }))
  .get("/", validate("query", EventQuerySchema), async (c) => {
    const { sub } = c.get("jwtPayload") as { sub: string };
    const { type, entityId, limit } = c.req.valid("query");

    // A user only ever sees events they caused
    const rows = await db
      .select()
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.actorId, sub),
          type ? eq(auditEvents.type, type) : undefined,
          entityId ? eq(auditEvents.entityId, entityId) : undefined
        )
      )
      .orderBy(desc(auditEvents.occurredAt))
      .limit(limit);

    return c.json(
      rows.map((r) => ({
        id: r.id,
        eventId: r.eventId,
        type: r.type,
        entityId: r.entityId,
        data: r.payload,
        occurredAt: r.occurredAt.toISOString(),
        receivedAt: r.receivedAt.toISOString(),
      }))
    );
  });
