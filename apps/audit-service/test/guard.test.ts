// Pure unit test of the safety guard (no database involved)
import { describe, expect, it } from "bun:test";
import { assertTestDatabase } from "./guard.js";

describe("test database guard", () => {
  it("accepts *_test databases", () => {
    expect(assertTestDatabase("postgres://u:p@localhost:5433/audit_test", "x")).toBe("audit_test");
  });

  it("refuses the dev database, other names, and missing or broken URLs", () => {
    for (const url of [
      "postgres://u:p@localhost:5433/audit",
      "postgres://u:p@localhost:5433/audit_test_backup",
      "postgres://u:p@localhost:5433/",
      "not a url",
      undefined,
    ]) {
      expect(() => assertTestDatabase(url, "x")).toThrow(/Refusing to run tests/);
    }
  });
});
