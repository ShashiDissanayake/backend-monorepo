// Postgres error 23505 = unique constraint violation (e.g. duplicate email).
// Drizzle may wrap the driver error, so check the cause too.
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}