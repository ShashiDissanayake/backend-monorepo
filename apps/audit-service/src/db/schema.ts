import { index, jsonb, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Set by the sender; UNIQUE makes a re-delivered event a no-op (idempotency)
    eventId: uuid("event_id").notNull().unique(),
    type: varchar("type", { length: 50 }).notNull(),
    actorId: uuid("actor_id").notNull(),
    entityId: uuid("entity_id").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_events_actor_id_idx").on(t.actorId), index("audit_events_entity_id_idx").on(t.entityId)]
);

export type AuditEvent = typeof auditEvents.$inferSelect;
