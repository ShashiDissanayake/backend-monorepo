import type { FastifyInstance } from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import Type from "typebox";
import {
  TourSchema,
  TourParamsSchema,
  CreateTourSchema,
  ErrorSchema,
  type Tour,
} from "../schemas/tour.js";

// Internal record has an extra field that must NOT reach clients
type TourRecord = Tour & { internalNote: string };

const tours: TourRecord[] = [
  { id: "T-001", title: "Ella Hiking Trip", price: 15000, internalNote: "Vendor commission 12%" },
  { id: "T-002", title: "Kandy City Tour", price: 8000, internalNote: "Guide contract ends in Jan" },
];

export default async function tourRoutes(fastify: FastifyInstance) {
  // Enable TypeBox typing inside this plugin scope
  const app = fastify.withTypeProvider<TypeBoxTypeProvider>();

  // GET /tours
  app.get(
    "/",
    { schema: { response: { 200: Type.Array(TourSchema) } } },
    async () => tours
  );

  // GET /tours/:id
  app.get(
    "/:id",
    {
      schema: {
        params: TourParamsSchema,
        response: { 200: TourSchema, 404: ErrorSchema },
      },
    },
    async (request, reply) => {
      // request.params.id is typed as string automatically
      const tour = tours.find((t) => t.id === request.params.id);
      if (!tour) {
        return reply.code(404).send({ error: "Tour not found" });
      }
      return tour;
    }
  );

  // POST /tours
  app.post(
    "/",
    {
      schema: {
        body: CreateTourSchema,
        response: { 201: TourSchema },
      },
    },
    async (request, reply) => {
      // request.body is typed as { title: string; price: number }
      const { title, price } = request.body;
      const newTour: TourRecord = {
        id: `T-${String(tours.length + 1).padStart(3, "0")}`,
        title,
        price,
        internalNote: "Created via API",
      };
      tours.push(newTour);
      return reply.code(201).send(newTour);
    }
  );
}