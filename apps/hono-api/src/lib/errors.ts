import { STATUS_CODES } from "node:http";
import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";

type FieldError = { field: string; message: string };

// Builds an RFC 7807 response through the Hono context,
// so headers set earlier by middleware (X-Request-Id) are kept
export function problem(c: Context, status: number, detail: string, errors?: FieldError[]) {
  const body = {
    type: "about:blank",
    title: STATUS_CODES[status] ?? "Error",
    status,
    detail,
    instance: c.req.path,
    errors,
  };
  c.header("Content-Type", "application/problem+json");
  return c.body(JSON.stringify(body), status as ContentfulStatusCode);
}

// Equivalent of Fastify's setErrorHandler
export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof HTTPException) {
    // Errors we threw on purpose (404, 401, 400 validation)
    const errors =
      err.cause instanceof ZodError
        ? err.cause.issues.map((i) => ({
            field: i.path.join(".") || "(root)",
            message: i.message,
          }))
        : undefined;
    console.warn(`WARN ${c.req.method} ${c.req.path} -> ${err.status}: ${err.message}`);
    return problem(c, err.status, err.message, errors);
  }

  // Anything else is a bug: log the details, hide them from the client
  console.error(`ERROR ${c.req.method} ${c.req.path}`, err);
  return problem(c, 500, "An unexpected error occurred");
};

// Equivalent of Fastify's setNotFoundHandler
export const notFoundHandler: NotFoundHandler = (c) => {
  console.warn(`WARN route not found: ${c.req.method} ${c.req.path}`);
  return problem(c, 404, `Route ${c.req.method} ${c.req.path} not found`);
};