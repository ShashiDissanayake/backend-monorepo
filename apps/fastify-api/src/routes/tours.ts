import type { FastifyPluginAsync } from "fastify";

type Tour = { id: string; title: string; price: number };

// In-memory data for now (a database comes in Phase 4)
const tours: Tour[] = [
  { id: "T-001", title: "Ella Hiking Trip", price: 15000 },
  { id: "T-002", title: "Kandy City Tour", price: 8000 },
];

const tourRoutes: FastifyPluginAsync = async (app) => {
  // GET /tours
  app.get("/", async () => tours);

  // GET /tours/:id
  app.get<{ Params: { id: string } }>("/:id", async (req, reply) => {
    const tour = tours.find((t) => t.id === req.params.id);
    if (!tour) return reply.code(404).send({ error: "Tour not found" });
    return tour;
  });
};

export default tourRoutes;