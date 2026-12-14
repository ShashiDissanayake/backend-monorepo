import { z } from "zod";

export const EventType = z.enum(["task.created", "task.updated", "task.deleted"]);

// Body of a webhook sent by task-api
export const TaskEventSchema = z.object({
  eventId: z.uuid(),
  type: EventType,
  occurredAt: z.iso.datetime(),
  actorId: z.uuid(),
  entityId: z.uuid(),
  data: z.record(z.string(), z.unknown()),
});

// Query string of GET /events
export const EventQuerySchema = z.object({
  type: EventType.optional(),
  entityId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type TaskEvent = z.infer<typeof TaskEventSchema>;
