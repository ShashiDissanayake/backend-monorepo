import type { FastifyInstance } from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import Type from "typebox";
import {
  CreateTaskSchema,
  TaskParamsSchema,
  TaskQuerySchema,
  TaskSchema,
  UpdateTaskSchema,
} from "../schemas/task.js";
import { bearerSecurity } from "../schemas/auth.js";
import { ProblemSchema } from "../schemas/problem.js";
import { taskRepo } from "../repositories/task.repo.js";
import { AppError } from "../errors.js";

const tags = ["tasks"];
// 404, not 403, for another user's task: don't reveal that it exists
const notFound = (id: string) => new AppError(404, `Task ${id} not found`);

export default async function taskRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<TypeBoxTypeProvider>();

  // Every route in this plugin needs a valid token (encapsulation, Phase 2)
  app.addHook("onRequest", app.authenticate);

  app.get(
    "/",
    {
      schema: {
        tags,
        summary: "List my tasks (newest first)",
        security: bearerSecurity,
        querystring: TaskQuerySchema,
        response: { 200: Type.Array(TaskSchema), 400: ProblemSchema, 401: ProblemSchema },
      },
    },
    async (request) => taskRepo.list(request.user.sub, request.query)
  );

  app.get(
    "/:id",
    {
      schema: {
        tags,
        summary: "Get one of my tasks",
        security: bearerSecurity,
        params: TaskParamsSchema,
        response: { 200: TaskSchema, 400: ProblemSchema, 401: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const task = await taskRepo.findById(request.user.sub, request.params.id);
      if (!task) throw notFound(request.params.id);
      return task;
    }
  );

  app.post(
    "/",
    {
      schema: {
        tags,
        summary: "Create a task",
        security: bearerSecurity,
        body: CreateTaskSchema,
        response: { 201: TaskSchema, 400: ProblemSchema, 401: ProblemSchema },
      },
    },
    async (request, reply) => {
      const task = await taskRepo.create(request.user.sub, request.body);
      request.log.info({ taskId: task.id, userId: request.user.sub }, "task created");
      return reply.code(201).send(task);
    }
  );

  app.patch(
    "/:id",
    {
      schema: {
        tags,
        summary: "Update part of one of my tasks",
        security: bearerSecurity,
        params: TaskParamsSchema,
        body: UpdateTaskSchema,
        response: { 200: TaskSchema, 400: ProblemSchema, 401: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const task = await taskRepo.update(request.user.sub, request.params.id, request.body);
      if (!task) throw notFound(request.params.id);
      return task;
    }
  );

  app.delete(
    "/:id",
    {
      schema: {
        tags,
        summary: "Delete one of my tasks",
        security: bearerSecurity,
        params: TaskParamsSchema,
        response: { 204: Type.Null(), 400: ProblemSchema, 401: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request, reply) => {
      const removed = await taskRepo.remove(request.user.sub, request.params.id);
      if (!removed) throw notFound(request.params.id);
      return reply.code(204).send(null);
    }
  );
}