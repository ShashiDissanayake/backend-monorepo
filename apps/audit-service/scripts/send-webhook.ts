// Webhook test/attack simulator.
// Usage (from apps/audit-service, Bun loads .env): bun scripts/send-webhook.ts <mode>
// Modes: valid | unsigned | tampered | old | duplicate
import { createHmac, randomUUID } from "node:crypto";

const URL = "http://localhost:3003/webhooks/task-events";
const secret = process.env.WEBHOOK_SECRET;
if (!secret) {
  console.error("WEBHOOK_SECRET is not set (run from apps/audit-service)");
  process.exit(1);
}

const modes = ["valid", "unsigned", "tampered", "old", "duplicate"] as const;
type Mode = (typeof modes)[number];
const mode = (process.argv[2] ?? "valid") as Mode;
if (!modes.includes(mode)) {
  console.error(`Unknown mode "${mode}". Use one of: ${modes.join(", ")}`);
  process.exit(1);
}

const sign = (timestamp: number, body: string) =>
  "sha256=" + createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

const event = {
  eventId: randomUUID(),
  type: "task.created",
  occurredAt: new Date().toISOString(),
  actorId: randomUUID(),
  entityId: randomUUID(),
  data: { title: "From test script" },
};
const body = JSON.stringify(event);
const now = Math.floor(Date.now() / 1000);

async function send(headers: Record<string, string>, payload: string) {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: payload,
  });
  console.log(`${mode} -> ${res.status} ${await res.text()}`);
}

const signedHeaders = (timestamp: number, payload: string) => ({
  "x-webhook-timestamp": String(timestamp),
  "x-webhook-signature": sign(timestamp, payload),
});

switch (mode) {
  case "valid":
    await send(signedHeaders(now, body), body);
    break;
  case "unsigned":
    await send({}, body);
    break;
  case "tampered": {
    // Sign the original body, then change it in transit
    const headers = signedHeaders(now, body);
    const tampered = JSON.stringify({ ...event, data: { title: "Tampered!" } });
    await send(headers, tampered);
    break;
  }
  case "old": {
    // Correct signature, but 10 minutes old: a replayed request
    const old = now - 10 * 60;
    await send(signedHeaders(old, body), body);
    break;
  }
  case "duplicate": {
    // The identical signed request twice: second one must be duplicate=true
    const headers = signedHeaders(now, body);
    await send(headers, body);
    await send(headers, body);
    break;
  }
}
