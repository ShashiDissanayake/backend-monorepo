import type { ValidationTargets } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator as zv } from "@hono/zod-validator";
import type { ZodType } from "zod";

// Wraps zValidator so every validation failure goes through onError
// and comes back as RFC 7807 (default would be a plain JSON 400)
export const validate = <T extends ZodType, Target extends keyof ValidationTargets>(
  target: Target,
  schema: T
) =>
  zv(target, schema, (result) => {
    if (!result.success) {
      const first = result.error.issues[0];
      const message = first
        ? `${target}/${first.path.join(".") || "(root)"}: ${first.message}`
        : "Invalid request";
      throw new HTTPException(400, { message, cause: result.error });
    }
  });