import { beforeEach, describe, expect, it } from "bun:test";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { tourRepo } from "./repositories/tour.repo.js";

type TourBody = { id: string; title: string; price: number };
type ProblemBody = {
  status: number;
  detail: string;
  errors?: { field: string; message: string }[];
};

// Builds a JSON request init for POST / PATCH
const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

// Every test starts with the same two tours
beforeEach(() => tourRepo.reset());

describe("Web standard API", () => {
  it("handles a plain Request object with no server running", async () => {
    const res = await app.fetch(new Request("http://localhost/health"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", runtime: "bun" });
  });
});

describe("GET /tours", () => {
  it("lists tours without internal fields", async () => {
    const res = await app.request("/tours");
    const body = (await res.json()) as TourBody[];

    expect(res.status).toBe(200);
    expect(body).toHaveLength(2);
    expect(body[0]).not.toHaveProperty("internalNote");
  });

  it("filters with q and limit", async () => {
    const res = await app.request("/tours?q=ella&limit=1");
    const body = (await res.json()) as TourBody[];

    expect(body).toHaveLength(1);
    expect(body[0]?.id).toBe("T-001");
  });
});

describe("GET /tours/:id", () => {
  it("returns 404 problem details for an unknown tour", async () => {
    const res = await app.request("/tours/T-999");
    const body = (await res.json()) as ProblemBody;

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(body.detail).toBe("Tour T-999 not found");
  });

  it("keeps X-Request-Id on error responses (regression test)", async () => {
    const res = await app.request("/tours/T-999");
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("rejects an id with the wrong format", async () => {
    const res = await app.request("/tours/abc");
    expect(res.status).toBe(400);
  });
});

describe("POST /tours", () => {
  it("creates a tour", async () => {
    const res = await app.request("/tours", jsonInit("POST", { title: "Yala Safari", price: 20000 }));
    const body = (await res.json()) as TourBody;

    expect(res.status).toBe(201);
    expect(body).toEqual({ id: "T-003", title: "Yala Safari", price: 20000 });
  });

  it("reports every validation error at once", async () => {
    const res = await app.request("/tours", jsonInit("POST", { title: "Hi", price: -5 }));
    const body = (await res.json()) as ProblemBody;

    expect(res.status).toBe(400);
    expect(body.errors).toHaveLength(2);
  });

  it("does not coerce a string price in the body", async () => {
    const res = await app.request("/tours", jsonInit("POST", { title: "Galle Fort Walk", price: "500" }));
    expect(res.status).toBe(400);
  });
});

describe("PATCH and DELETE", () => {
  it("updates only the given fields", async () => {
    const res = await app.request("/tours/T-002", jsonInit("PATCH", { price: 9500 }));
    const body = (await res.json()) as TourBody;

    expect(res.status).toBe(200);
    expect(body).toEqual({ id: "T-002", title: "Kandy City Tour", price: 9500 });
  });

  it("deletes a tour, then returns 404 for it", async () => {
    const del = await app.request("/tours/T-001", { method: "DELETE" });
    expect(del.status).toBe(204);

    const get = await app.request("/tours/T-001");
    expect(get.status).toBe(404);
  });
});

describe("Vendor auth", () => {
  it("rejects a request without an API key", async () => {
    const res = await app.request("/vendor/me");
    expect(res.status).toBe(401);
  });

  it("returns the typed vendor context with a valid key", async () => {
    const res = await app.request("/vendor/me", {
      headers: { "x-api-key": env.VENDOR_API_KEY },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ vendor: { id: "V-001", role: "vendor" } });
  });
});