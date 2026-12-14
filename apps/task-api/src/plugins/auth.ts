import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import type { FastifyRequest } from "fastify";
import { env } from "../config/env.js";

// What goes into the token, and what request.user holds after verification
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; email: string };
    user: { sub: string; email: string; iat: number; exp: number };
  }
}

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

export default fp(
  async (app) => {
    await app.register(jwt, {
      secret: env.JWT_SECRET,
      sign: { expiresIn: "15m" },
    });

    // Use as an onRequest hook: throws 401 if the token is missing, invalid or expired
    app.decorate("authenticate", async (request: FastifyRequest) => {
      await request.jwtVerify();
    });
  },
  { name: "auth" }
);