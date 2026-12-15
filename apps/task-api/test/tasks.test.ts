import { beforeEach, describe, expect, it } from "bun:test";
import { createTask, createUser, login, register, request, resetDb, type TaskBody } from "./helpers.js";

beforeEach(resetDb);

const PROBLEM_JSON = /^application\/problem\+json/;

describe("happy path", () => {
  it("register -> login -> create -> list -> get -> update -> delete -> 404", async () => {
    const reg = await register("alice@example.com");
    expect(reg.statusCode).toBe(201);

    const log = await login("alice@example.com");
    expect(log.statusCode).toBe(200);
    const { accessToken, tokenType } = log.json<{ accessToken: string; tokenType: string }>();
    expect(tokenType).toBe("Bearer");
    const token = accessToken;

    // Create
    const created = await request({
      method: "POST",
      url: "/tasks",
      token,
      body: { title: "Buy milk", description: "2 litres" },
    });
    expect(created.statusCode).toBe(201);
    const task = created.json<TaskBody>();
    expect(task).toMatchObject({ title: "Buy milk", description: "2 litres", status: "todo", dueDate: null });

    // List
    const list = await request({ method: "GET", url: "/tasks", token });
    expect(list.statusCode).toBe(200);
    expect(list.json<TaskBody[]>().map((t) => t.id)).toEqual([task.id]);

    // Get
    const got = await request({ method: "GET", url: `/tasks/${task.id}`, token });
    expect(got.statusCode).toBe(200);
    expect(got.json<TaskBody>()).toEqual(task);

    // Update
    const updated = await request({ method: "PATCH", url: `/tasks/${task.id}`, token, body: { status: "done" } });
    expect(updated.statusCode).toBe(200);
    const after = updated.json<TaskBody>();
    expect(after.status).toBe("done");
    expect(after.title).toBe("Buy milk");
    expect(new Date(after.updatedAt).getTime()).toBeGreaterThan(new Date(after.createdAt).getTime());

    // Delete
    const del = await request({ method: "DELETE", url: `/tasks/${task.id}`, token });
    expect(del.statusCode).toBe(204);
    expect(del.body).toBe("");

    // Gone
    const gone = await request({ method: "GET", url: `/tasks/${task.id}`, token });
    expect(gone.statusCode).toBe(404);
  });
});

describe("isolation between users", () => {
  it("user B can neither read, change nor delete user A's task", async () => {
    const a = await createUser("a@example.com");
    const b = await createUser("b@example.com");
    const task = await createTask(a.token, { title: "A's secret task" });
    const url = `/tasks/${task.id}`;

    // 404 (not 403): B must not even learn that the task exists
    expect((await request({ method: "GET", url, token: b.token })).statusCode).toBe(404);
    expect((await request({ method: "PATCH", url, token: b.token, body: { title: "hacked" } })).statusCode).toBe(404);
    expect((await request({ method: "DELETE", url, token: b.token })).statusCode).toBe(404);

    // A's task is untouched
    const stillThere = await request({ method: "GET", url, token: a.token });
    expect(stillThere.statusCode).toBe(200);
    expect(stillThere.json<TaskBody>()).toEqual(task);

    // B's list is empty
    const bList = await request({ method: "GET", url: "/tasks", token: b.token });
    expect(bList.statusCode).toBe(200);
    expect(bList.json<TaskBody[]>()).toEqual([]);
  });
});

describe("validation", () => {
  it("rejects a non-UUID id with 400 problem+json", async () => {
    const { token } = await createUser("v@example.com");
    const res = await request({ method: "GET", url: "/tasks/not-a-uuid", token });
    expect(res.statusCode).toBe(400);
    expect(res.headers["content-type"]).toMatch(PROBLEM_JSON);
    expect(res.json()).toMatchObject({ status: 400, title: "Bad Request" });
  });

  it("rejects an invalid status on create and update with 400 problem+json", async () => {
    const { token } = await createUser("v@example.com");

    const create = await request({ method: "POST", url: "/tasks", token, body: { title: "x", status: "bogus" } });
    expect(create.statusCode).toBe(400);
    expect(create.headers["content-type"]).toMatch(PROBLEM_JSON);

    const task = await createTask(token);
    const update = await request({ method: "PATCH", url: `/tasks/${task.id}`, token, body: { status: "bogus" } });
    expect(update.statusCode).toBe(400);
    expect(update.headers["content-type"]).toMatch(PROBLEM_JSON);
    const problem = update.json<{ errors: { field: string }[] }>();
    expect(problem.errors.length).toBeGreaterThan(0);
  });
});
