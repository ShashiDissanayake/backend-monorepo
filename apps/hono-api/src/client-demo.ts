import { hc } from "hono/client";
import type { AppType } from "./app.js";

// "import type" brings in types only; no server code runs here
const client = hc<AppType>("http://localhost:3001");

// GET /tours?q=ella  (query values are always strings)
const listRes = await client.tours.$get({ query: { q: "ella", limit: "5" } });
const tours = await listRes.json(); // typed as { id, title, price }[]
console.log("tours:", tours);

// POST /tours (the body is type-checked)
const createRes = await client.tours.$post({
  json: { title: "Mirissa Whale Watching", price: 18000 },
});
if (createRes.status === 201) {
  const created = await createRes.json();
  console.log("created:", created.id, created.title);
}

// GET /tours/:id (path params use bracket syntax)
const oneRes = await client.tours[":id"].$get({ param: { id: "T-001" } });
if (oneRes.ok) {
  console.log("one:", await oneRes.json());
}

// GET /vendor/me with a header
const meRes = await client.vendor.me.$get(undefined, {
  headers: { "x-api-key": "vendor-key-123" },
});
console.log("vendor:", await meRes.json());