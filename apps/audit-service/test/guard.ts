// Throws unless the URL points to a database whose name ends in "_test".
// Returns the database name so callers can log it.
export function assertTestDatabase(url: string | undefined, source: string): string {
  let name = "";
  try {
    name = url ? decodeURIComponent(new URL(url).pathname.replace(/^\//, "")) : "";
  } catch {
    // unparsable URL: name stays empty and the check below fails
  }
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests: ${source} points to database "${name || "(none)"}". ` +
        `Tests truncate tables and may only run against a *_test database (see .env.test).`
    );
  }
  return name;
}
