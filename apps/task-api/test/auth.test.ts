import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "bun:test";
import { client } from "../src/db/client.js";
import { createUser, login, nextIp, PASSWORD, register, request, resetDb } from "./helpers.js";

beforeEach(resetDb);

const PROBLEM_JSON = /^application\/problem\+json/;

describe("authentication", () => {
  it("rejects a request without a token (401)", async () => {
    const res = await request({ method: "GET", url: "/tasks" });
    expect(res.statusCode).toBe(401);
    expect(res.headers["content-type"]).toMatch(PROBLEM_JSON);
  });

  it("rejects a tampered token (401)", async () => {
    const { token } = await createUser("t@example.com");
    // Change the payload (claim to be someone else) but keep the old signature
    const [header, payload, signature] = token.split(".");
    const claims = JSON.parse(Buffer.from(payload!, "base64url").toString());
    claims.sub = randomUUID();
    const forged = [header, Buffer.from(JSON.stringify(claims)).toString("base64url"), signature].join(".");

    const res = await request({ method: "GET", url: "/tasks", token: forged });
    expect(res.statusCode).toBe(401);
  });

  it("gives the same 401 message for a wrong password and an unknown email", async () => {
    await register("known@example.com");

    const wrongPassword = await login("known@example.com", "wrong-password-123");
    const unknownEmail = await login("nobody@example.com", PASSWORD);

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    // Same message: the response must not reveal which emails are registered
    expect(wrongPassword.json().detail).toBe(unknownEmail.json().detail);
  });

  it("rejects a duplicate email (409), also when it only differs in case", async () => {
    expect((await register("dup@example.com")).statusCode).toBe(201);
    expect((await register("dup@example.com")).statusCode).toBe(409);
    // Emails are normalized (trim + lowercase) before saving
    const upper = await register("DUP@Example.COM");
    expect(upper.statusCode).toBe(409);
    expect(upper.headers["content-type"]).toMatch(PROBLEM_JSON);
  });

  it("rejects a password shorter than 8 characters (400)", async () => {
    const res = await register("short@example.com", "1234567");
    expect(res.statusCode).toBe(400);
    expect(res.headers["content-type"]).toMatch(PROBLEM_JSON);
  });

  it("never returns the password or its hash on register", async () => {
    const res = await register("safe@example.com");
    expect(res.statusCode).toBe(201);
    const body = res.json<Record<string, unknown>>();
    expect(Object.keys(body).sort()).toEqual(["email", "id"]);
    expect(res.body).not.toContain(PASSWORD);
    expect(res.body.toLowerCase()).not.toContain("argon");
    expect(res.body.toLowerCase()).not.toContain("hash");
  });
});

describe("rate limiting", () => {
  it("returns 429 on the 6th login attempt within a minute from one IP", async () => {
    const ip = nextIp(); // same IP for every attempt
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await login("brute@example.com", "guess-number-" + i, ip)).statusCode);
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
  });
});

describe("password storage", () => {
  it("stores passwords as argon2id hashes", async () => {
    await register("hash@example.com");
    const rows = await client<{ password_hash: string }[]>`
      SELECT password_hash FROM users WHERE email = ${"hash@example.com"}`;
    expect(rows).toHaveLength(1);
    expect(rows[0]!.password_hash.startsWith("$argon2id$")).toBe(true);
    expect(rows[0]!.password_hash).not.toContain(PASSWORD);
  });
});
