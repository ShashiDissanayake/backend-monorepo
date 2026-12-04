import type { FastifyInstance } from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import Type from "typebox";
import {
  TourSchema,
  TourParamsSchema,
  CreateTourSchema,
  UpdateTourSchema,
  TourQuerySchema,
} from "../schemas/tour.js";
import { ProblemSchema } from "../schemas/problem.js";
import { tourRepo } from "../repositories/tour.repo.js";
import { AppError } from "../errors.js";

const tags = ["tours"];

export default async function tourRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<TypeBoxTypeProvider>();

  // GET /tours
  app.get(
    "/",
    {
      schema: {
        tags,
        summary: "List tours",
        querystring: TourQuerySchema,
        response: { 200: Type.Array(TourSchema), 400: ProblemSchema },
      },
    },
    async (request) => tourRepo.list(request.query)
  );

  // GET /tours/:id
  app.get(
    "/:id",
    {
      schema: {
        tags,
        summary: "Get a tour by id",
        params: TourParamsSchema,
        response: { 200: TourSchema, 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const tour = tourRepo.findById(request.params.id);
      if (!tour) throw new AppError(404, `Tour ${request.params.id} not found`);
      return tour;
    }
  );

  // POST /tours
  app.post(
    "/",
    {
      schema: {
        tags,
        summary: "Create a tour",
        body: CreateTourSchema,
        response: { 201: TourSchema, 400: ProblemSchema },
      },
    },
    async (request, reply) => {
      const tour = tourRepo.create(request.body);
      request.log.info({ tourId: tour.id }, "tour created");
      return reply.code(201).send(tour);
    }
  );

  // PATCH /tours/:id
  app.patch(
    "/:id",
    {
      schema: {
        tags,
        summary: "Update part of a tour",
        params: TourParamsSchema,
        body: UpdateTourSchema,
        response: { 200: TourSchema, 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request) => {
      const tour = tourRepo.update(request.params.id, request.body);
      if (!tour) throw new AppError(404, `Tour ${request.params.id} not found`);
      return tour;
    }
  );

  // DELETE /tours/:id
  app.delete(
    "/:id",
    {
      schema: {
        tags,
        summary: "Delete a tour",
        params: TourParamsSchema,
        response: { 204: Type.Null(), 400: ProblemSchema, 404: ProblemSchema },
      },
    },
    async (request, reply) => {
      const removed = tourRepo.remove(request.params.id);
      if (!removed) throw new AppError(404, `Tour ${request.params.id} not found`);
      return reply.code(204).send(null);
    }
  );
}