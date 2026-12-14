import type { FastifyInstance } from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import { hash, verify } from "@node-rs/argon2";
import { bearerSecurity, CredentialsSchema, TokenSchema, UserSchema } from "../schemas/auth.js";
import { ProblemSchema } from "../schemas/problem.js";
import { userRepo } from "../repositories/user.repo.js";
import { AppError } from "../errors.js";

const tags = ["auth"];

// Stricter limit for auth routes: 5 attempts per minute per IP (stops brute force)
const strictLimit = { rateLimit: { max: 5, timeWindow: "1 minute" } };

// Used when the email does not exist, so login takes the same time either way
// and response timing can't reveal which emails are registered
const DUMMY_HASH = await hash("dummy-password-for-timing");

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export default async function authRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<TypeBoxTypeProvider>();

  app.post(
    "/register",
    {
      config: strictLimit,
      schema: {
        tags,
        summary: "Create an account",
        body: CredentialsSchema,
        response: { 201: UserSchema, 400: ProblemSchema, 409: ProblemSchema, 429: ProblemSchema },
      },
    },
    async (request, reply) => {
      const email = normalizeEmail(request.body.email);
      const passwordHash = await hash(request.body.password); // argon2id
      const user = await userRepo.create(email, passwordHash);
      request.log.info({ userId: user.id }, "user registered"); // never log the password
      return reply.code(201).send(user);
    }
  );

  app.post(
    "/login",
    {
      config: strictLimit,
      schema: {
        tags,
        summary: "Log in and get an access token",
        body: CredentialsSchema,
        response: { 200: TokenSchema, 400: ProblemSchema, 401: ProblemSchema, 429: ProblemSchema },
      },
    },
    async (request) => {
      const user = await userRepo.findByEmail(normalizeEmail(request.body.email));
      const valid = await verify(user?.passwordHash ?? DUMMY_HASH, request.body.password);

      // Same message for "no such email" and "wrong password"
      if (!user || !valid) throw new AppError(401, "Invalid email or password");

      const accessToken = app.jwt.sign({ sub: user.id, email: user.email });
      return { accessToken, tokenType: "Bearer" as const, expiresIn: 15 * 60 };
    }
  );

  app.get(
    "/me",
    {
      onRequest: [app.authenticate],
      schema: {
        tags,
        summary: "The logged-in user",
        security: bearerSecurity,
        response: { 200: UserSchema, 401: ProblemSchema },
      },
    },
    async (request) => {
      const user = await userRepo.findById(request.user.sub);
      if (!user) throw new AppError(401, "User no longer exists");
      return user;
    }
  );
}