import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "bun:test";
import { getEvents, makeEvent, resetDb, sendWebhook, tokenFor } from "./helpers.js";

beforeEach(resetDb);

type EventDto = {
  id: string;
  eventId: string;
  type: string;
  entityId: string;
  data: Record<string, unknown>;
  occurredAt: string;
  receivedAt: string;
};

const userA = randomUUID();
const userB = randomUUID();
const taskId = randomUUID();

// A's history for one task, delivered out of order on purpose
async function seedEvents() {
  const at = (min: number) => new Date(Date.UTC(2026, 0, 1, 12, min)).toISOString();
  const events = [
    makeEvent({ actorId: userA, entityId: taskId, type: "task.updated", occurredAt: at(5), data: { changes: { status: "done" } } }),
    makeEvent({ actorId: userA, entityId: taskId, type: "task.created", occurredAt: at(0), data: { title: "T", status: "todo" } }),
    makeEvent({ actorId: userA, entityId: taskId, type: "task.deleted", occurredAt: at(10), data: {} }),
  ];
  for (const e of events) expect((await sendWebhook(e)).status).toBe(202);
}

describe("GET /events", () => {
  it("rejects a request without a token (401)", async () => {
    const res = await getEvents();
    expect(res.status).toBe(401);
  });

  it("returns only the caller's events, newest first", async () => {
    await seedEvents();
    // Someone else's event must never show up for A
    await sendWebhook(makeEvent({ actorId: userB }));

    const res = await getEvents(await tokenFor(userA));
    expect(res.status).toBe(200);
    const body = (await res.json()) as EventDto[];
    expect(body.map((e) => e.type)).toEqual(["task.deleted", "task.updated", "task.created"]);
    expect(body.every((e) => e.entityId === taskId)).toBe(true);
    expect(body[1]!.data).toEqual({ changes: { status: "done" } });
    expect(Object.keys(body[0]!).sort()).toEqual(
      ["data", "entityId", "eventId", "id", "occurredAt", "receivedAt", "type"].sort()
    );
  });

  it("filters by type", async () => {
    await seedEvents();
    const res = await getEvents(await tokenFor(userA), "?type=task.created");
    expect(res.status).toBe(200);
    const body = (await res.json()) as EventDto[];
    expect(body).toHaveLength(1);
    expect(body[0]!.type).toBe("task.created");
  });

  it("user B sees none of A's events", async () => {
    await seedEvents();
    const res = await getEvents(await tokenFor(userB));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("rejects a token signed with another secret (401)", async () => {
    const { sign } = await import("hono/jwt");
    const forged = await sign({ sub: userA, exp: Math.floor(Date.now() / 1000) + 60 }, "x".repeat(64), "HS256");
    const res = await getEvents(forged);
    expect(res.status).toBe(401);
  });
});
