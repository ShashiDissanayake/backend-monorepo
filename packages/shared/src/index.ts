import { z } from "zod";

// Fetch a URL and validate the JSON response with a Zod schema
export async function fetchValidated<T>(url: string, schema: z.ZodType<T>): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json: unknown = await res.json();
  return schema.parse(json);
}

// Standard API response shape for all apps
export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: string };