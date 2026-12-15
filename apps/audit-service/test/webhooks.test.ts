import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "bun:test";
import { countRows, makeEvent, nowSeconds, resetDb, sendWebhook } from "./helpers.js";

beforeEach(resetDb);

const PROBLEM_JSON = /^application\/problem\+json/;

describe("POST /webhooks/task-events: accepted events", () => {
  it("stores a valid signed event (202, duplicate: false)", async () => {
    const event = makeEvent();
    const res = await sendWebhook(event);
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ received: true, duplicate: false });
    expect(await countRows(event.eventId)).toBe(1);
  });

  it("is idempotent: the same event twice is stored once (duplicate: true)", async () => {
    const event = makeEvent();
    const first = await sendWebhook(event);
    const second = await sendWebhook(event);
    expect(await first.json()).toEqual({ received: true, duplicate: false });
    expect(second.status).toBe(202);
    expect(await second.json()).toEqual({ received: true, duplicate: true });
    expect(await countRows()).toBe(1);
  });
});

describe("POST /webhooks/task-events: signature checks (401)", () => {
  const expect401 = async (res: Response, detail: string) => {
    expect(res.status).toBe(401);
    expect(res.headers.get("content-type")).toMatch(PROBLEM_JSON);
    expect((await res.json()).detail).toBe(detail);
    expect(await countRows()).toBe(0); // nothing stored
  };

  it("rejects an unsigned request", async () => {
    await expect401(await sendWebhook(makeEvent(), { unsigned: true }), "Missing webhook signature");
  });

  it("rejects a tampered body", async () => {
    const event = makeEvent();
    const tampered = JSON.stringify({ ...event, data: { title: "Tampered!" } });
    await expect401(await sendWebhook(event, { bodyOverride: tampered }), "Invalid webhook signature");
  });

  it("rejects a timestamp 10 minutes old (replay)", async () => {
    await expect401(
      await sendWebhook(makeEvent(), { timestamp: nowSeconds() - 10 * 60 }),
      "Webhook timestamp is too old"
    );
  });

  it("rejects a signature made with the wrong secret", async () => {
    const wrongSecret = randomBytes(48).toString("base64url");
    await expect401(await sendWebhook(makeEvent(), { secret: wrongSecret }), "Invalid webhook signature");
  });
});

describe("POST /webhooks/task-events: invalid payloads (400)", () => {
  it("rejects a correctly signed but invalid event with field errors", async () => {
    const res = await sendWebhook(makeEvent({ entityId: "not-a-uuid", type: "task.exploded" }));
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toMatch(PROBLEM_JSON);
    const problem = (await res.json()) as { status: number; errors: { field: string; message: string }[] };
    expect(problem.status).toBe(400);
    expect(problem.errors.map((e) => e.field).sort()).toEqual(["entityId", "type"]);
    expect(await countRows()).toBe(0);
  });

  it("rejects a correctly signed body that is not JSON", async () => {
    const res = await sendWebhook("this is not json");
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toMatch(PROBLEM_JSON);
    expect(await countRows()).toBe(0);
  });
});
