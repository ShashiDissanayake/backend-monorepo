import { STATUS_CODES } from "node:http";
import fp from "fastify-plugin";
import type { FastifyError } from "fastify";

export default fp(
  async (app) => {
    // Every thrown error (AppError, validation errors, crashes) ends up here
    app.setErrorHandler((error: FastifyError, request, reply) => {
      const status = error.statusCode ?? 500;
      const isServerError = status >= 500;

      if (isServerError) {
        request.log.error({ err: error }, "unhandled error"); // full details in the log only
      } else {
        request.log.warn({ detail: error.message }, "client error");
      }

      return reply
        .code(status)
        .type("application/problem+json")
        .send({
          type: "about:blank",
          title: STATUS_CODES[status] ?? "Error",
          status,
          // Never expose internal error messages to clients
          detail: isServerError ? "An unexpected error occurred" : error.message,
          instance: request.url,
          errors: error.validation?.map((v) => ({
            field: `${error.validationContext ?? ""}${v.instancePath}`,
            message: v.message ?? "is invalid",
          })),
        });
    });

    // Unknown routes use the same format
    app.setNotFoundHandler((request, reply) => {
      return reply
        .code(404)
        .type("application/problem+json")
        .send({
          type: "about:blank",
          title: "Not Found",
          status: 404,
          detail: `Route ${request.method} ${request.url} not found`,
          instance: request.url,
        });
    });
  },
  { name: "error-handler" }
);