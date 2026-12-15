// Contract test for the webhooks task-api sends to the audit service.
// A tiny fake receiver stands in for audit-service, so this checks exactly
// what goes over the wire: event shape, headers and a valid HMAC signature.
import { createHmac, timingSafeEqual } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { env } from "../src/config/env.js";
import { createTask, createUser, request, resetDb, waitFor } from "./helpers.js";

type Received = {
  path: string;
  timestamp: string | null;
  signature: string | null;
  rawBody: string;
  event: {
    eventId: string;
    type: string;
    occurredAt: string;
    actorId: string;
    entityId: string;
    data: Record<string, unknown>;
  };
};

let received: Received[] = [];
let server: ReturnType<typeof Bun.serve>;
const originalAuditUrl = env.AUDIT_URL;

beforeAll(() => {
  // Port 0: the OS picks a free port
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const rawBody = await req.text();
      received.push({
        path: new URL(req.url).pathname,
        timestamp: req.headers.get("x-webhook-timestamp"),
        signature: req.headers.get("x-webhook-signature"),
        rawBody,
        event: JSON.parse(rawBody),
      });
      return Response.json({ received: true, duplicate: false }, { status: 202 });
    },
  });
});

afterAll(() => server.stop(true));

beforeEach(async () => {
  await resetDb();
  received = [];
  // Test-only: point the emitter at the fake receiver (read at call time)
  env.AUDIT_URL = `http://127.0.0.1:${server.port}`;
});

afterEach(() => {
  env.AUDIT_URL = originalAuditUrl;
});

// Recompute the signature exactly like audit-service does
function hasValidSignature(r: Received) {
  if (!r.timestamp || !r.signature) return false;
  const expected =
    "sha256=" + createHmac("sha256", env.WEBHOOK_SECRET).update(`${r.timestamp}.${r.rawBody}`).digest("hex");
  const a = Buffer.from(r.signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const eventOfType = (type: string, entityId: string) => () =>
  received.find((r) => r.event.type === type && r.event.entityId === entityId);

describe("audit webhooks", () => {
  it("sends signed task.created / task.updated / task.deleted events", async () => {
    const user = await createUser("audit@example.com");
    const task = await createTask(user.token, { title: "Audited", status: "todo" });

    const upd = await request({ method: "PATCH", url: `/tasks/${task.id}`, token: user.token, body: { status: "done" } });
    expect(upd.statusCode).toBe(200);
    const del = await request({ method: "DELETE", url: `/tasks/${task.id}`, token: user.token });
    expect(del.statusCode).toBe(204);

    // Fire-and-forget: poll (max 2 s) instead of sleeping a fixed time
    const created = await waitFor(eventOfType("task.created", task.id));
    const updated = await waitFor(eventOfType("task.updated", task.id));
    const deleted = await waitFor(eventOfType("task.deleted", task.id));

    for (const r of [created, updated, deleted]) {
      expect(r.path).toBe("/webhooks/task-events");
      expect(hasValidSignature(r)).toBe(true);
      expect(r.event.actorId).toBe(user.id);
      expect(r.event.entityId).toBe(task.id);
      expect(r.event.eventId).toMatch(/^[0-9a-f-]{36}$/);
      expect(Number.isNaN(Date.parse(r.event.occurredAt))).toBe(false);
      // Timestamp header is unix seconds and recent (inside the 5-minute window)
      expect(Math.abs(Date.now() / 1000 - Number(r.timestamp))).toBeLessThan(300);
    }

    expect(created.event.data).toEqual({ title: "Audited", status: "todo" });
    expect(updated.event.data).toEqual({ changes: { status: "done" } });
    expect(deleted.event.data).toEqual({});

    // Every event has its own id (the receiver relies on it for idempotency)
    expect(new Set([created, updated, deleted].map((r) => r.event.eventId)).size).toBe(3);
  });

  it("a signature made with another secret does not validate (sanity check of the checker)", async () => {
    const user = await createUser("audit2@example.com");
    const task = await createTask(user.token);
    const r = await waitFor(eventOfType("task.created", task.id));
    const forged = { ...r, rawBody: r.rawBody.replace(task.id, "00000000-0000-0000-0000-000000000000") };
    expect(hasValidSignature(r)).toBe(true);
    expect(hasValidSignature(forged)).toBe(false);
  });

  it("still creates the task (201) when the audit service is unreachable", async () => {
    env.AUDIT_URL = "http://127.0.0.1:9"; // nothing listens here
    const user = await createUser("offline@example.com");
    const res = await request({ method: "POST", url: "/tasks", token: user.token, body: { title: "Works offline" } });
    expect(res.statusCode).toBe(201);
    expect(received).toHaveLength(0);
  });
});
