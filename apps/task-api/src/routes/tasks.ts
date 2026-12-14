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
import { ProblemSchema } from "../schemas/problem.js";
import { taskRepo } from "../repositories/task.repo.js";
import { AppError } from "../errors.js";

const tags = ["tasks"];
const notFound = (id: string) => new AppError(404, `Task ${id} not found`);

export default async function taskRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<TypeBoxTypeProvider>();

  app.get(
    "/",
    {
      schema: {
        tags,
        summary: "List tasks (newest first)",
        querystring: TaskQuerySchema,
        response: { 200: Type.Array(TaskSchema), 400: ProblemSchema },
      },
    },
    async (request) => taskRepo.list(request.query)
  );

  app.get(
    "/:id",
    {
      schema: {
        tags,
        summary: "Get a task",
        params: TaskParamsSchema,
        response: { 200: TaskSchema, 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const task = await taskRepo.findById(request.params.id);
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
        body: CreateTaskSchema,
        response: { 201: TaskSchema, 400: ProblemSchema },
      },
    },
    async (request, reply) => {
      const task = await taskRepo.create(request.body);
      request.log.info({ taskId: task.id }, "task created");
      return reply.code(201).send(task);
    }
  );

  app.patch(
    "/:id",
    {
      schema: {
        tags,
        summary: "Update part of a task",
        params: TaskParamsSchema,
        body: UpdateTaskSchema,
        response: { 200: TaskSchema, 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const task = await taskRepo.update(request.params.id, request.body);
      if (!task) throw notFound(request.params.id);
      return task;
    }
  );

  app.delete(
    "/:id",
    {
      schema: {
        tags,
        summary: "Delete a task",
        params: TaskParamsSchema,
        response: { 204: Type.Null(), 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request, reply) => {
      const removed = await taskRepo.remove(request.params.id);
      if (!removed) throw notFound(request.params.id);
      return reply.code(204).send(null);
    }
  );
}