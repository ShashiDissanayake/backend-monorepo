import { createHmac, randomUUID } from "node:crypto";
import { sign } from "hono/jwt";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { client } from "../src/db/client.js";

// Every test starts from an empty table
export async function resetDb() {
  await client`TRUNCATE audit_events RESTART IDENTITY CASCADE`;
}

export type TaskEventInput = {
  eventId: string;
  type: string;
  occurredAt: string;
  actorId: string;
  entityId: string;
  data: Record<string, unknown>;
};

// A valid task.created event with random ids; override any field
export const makeEvent = (overrides: Partial<TaskEventInput> = {}): TaskEventInput => ({
  eventId: randomUUID(),
  type: "task.created",
  occurredAt: new Date().toISOString(),
  actorId: randomUUID(),
  entityId: randomUUID(),
  data: { title: "From a test" },
  ...overrides,
});

export const nowSeconds = () => Math.floor(Date.now() / 1000);

// Same signing scheme as task-api's src/lib/audit.ts
export const signBody = (body: string, timestamp: number, secret = env.WEBHOOK_SECRET) =>
  "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

type SendOptions = {
  timestamp?: number; // defaults to now
  secret?: string; // defaults to the real WEBHOOK_SECRET
  unsigned?: boolean; // send without signature headers
  bodyOverride?: string; // send this body instead of the signed one (tampering)
};

// Builds, signs and sends a webhook through app.request() (no real server)
export function sendWebhook(payload: unknown, opts: SendOptions = {}) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  const timestamp = opts.timestamp ?? nowSeconds();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (!opts.unsigned) {
    headers["x-webhook-timestamp"] = String(timestamp);
    headers["x-webhook-signature"] = signBody(body, timestamp, opts.secret);
  }
  return app.request("/webhooks/task-events", {
    method: "POST",
    headers,
    body: opts.bodyOverride ?? body,
  });
}

// An access token like the ones task-api issues (HS256, shared JWT_SECRET)
export const tokenFor = (sub: string) =>
  sign({ sub, email: `${sub}@example.com`, exp: nowSeconds() + 5 * 60 }, env.JWT_SECRET, "HS256");

export function getEvents(token?: string, query = "") {
  return app.request(`/events${query}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

export async function countRows(eventId?: string) {
  const rows = (eventId
    ? await client`SELECT count(*)::int AS n FROM audit_events WHERE event_id = ${eventId}`
    : await client`SELECT count(*)::int AS n FROM audit_events`) as { n: number }[];
  return rows[0]!.n;
}
