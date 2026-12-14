import { createHmac, randomUUID } from "node:crypto";
import type { FastifyBaseLogger } from "fastify";
import { env } from "../config/env.js";

export type TaskEventType = "task.created" | "task.updated" | "task.deleted";

// Sends a signed webhook to the audit service.
// Never throws: auditing must not break (or slow down) the task request itself.
export async function emitTaskEvent(
  log: FastifyBaseLogger,
  type: TaskEventType,
  actorId: string,
  entityId: string,
  data: Record<string, unknown>
): Promise<void> {
  const body = JSON.stringify({
    eventId: randomUUID(),
    type,
    occurredAt: new Date().toISOString(),
    actorId,
    entityId,
    data,
  });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  // Sign "<timestamp>.<raw body>" exactly as the audit service verifies it
  const signature =
    "sha256=" + createHmac("sha256", env.WEBHOOK_SECRET).update(`${timestamp}.${body}`).digest("hex");

  try {
    const res = await fetch(`${env.AUDIT_URL}/webhooks/task-events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-timestamp": timestamp,
        "x-webhook-signature": signature,
      },
      body,
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      log.warn({ type, entityId, status: res.status }, "audit webhook rejected");
    }
  } catch (err) {
    log.warn({ type, entityId, err }, "audit webhook failed");
  }
}
