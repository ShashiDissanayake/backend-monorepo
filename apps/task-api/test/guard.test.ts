// Pure unit test of the safety guard (no database involved)
import { describe, expect, it } from "bun:test";
import { assertTestDatabase } from "./guard.js";

describe("test database guard", () => {
  it("accepts *_test databases", () => {
    expect(assertTestDatabase("postgres://u:p@localhost:5433/tasks_test", "x")).toBe("tasks_test");
  });

  it("refuses the dev database, other names, and missing or broken URLs", () => {
    for (const url of [
      "postgres://u:p@localhost:5433/tasks",
      "postgres://u:p@localhost:5433/tasks_test_backup",
      "postgres://u:p@localhost:5433/",
      "not a url",
      undefined,
    ]) {
      expect(() => assertTestDatabase(url, "x")).toThrow(/Refusing to run tests/);
    }
  });
});
