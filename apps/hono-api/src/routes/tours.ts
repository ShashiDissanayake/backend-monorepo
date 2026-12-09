import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { validate } from "../lib/validator.js";
import {
  TourSchema,
  TourParamsSchema,
  CreateTourSchema,
  UpdateTourSchema,
  TourQuerySchema,
} from "../schemas/tour.js";
import { tourRepo } from "../repositories/tour.repo.js";

// Hono does NOT filter responses for you. Zod's parse() drops unknown
// keys (like internalNote), so we run every outgoing tour through it.
const toPublic = (tour: unknown) => TourSchema.parse(tour);

const tourNotFound = (id: string) =>
  new HTTPException(404, { message: `Tour ${id} not found` });

export const tours = new Hono()
  // GET /tours
  .get("/", validate("query", TourQuerySchema), (c) => {
    const query = c.req.valid("query"); // typed: { q?, maxPrice?, limit }
    return c.json(tourRepo.list(query).map(toPublic));
  })

  // GET /tours/:id
  .get("/:id", validate("param", TourParamsSchema), (c) => {
    const { id } = c.req.valid("param");
    const tour = tourRepo.findById(id);
    if (!tour) throw tourNotFound(id);
    return c.json(toPublic(tour));
  })

  // POST /tours
  .post("/", validate("json", CreateTourSchema), (c) => {
    const tour = tourRepo.create(c.req.valid("json"));
    return c.json(toPublic(tour), 201);
  })

  // PATCH /tours/:id
  .patch(
    "/:id",
    validate("param", TourParamsSchema),
    validate("json", UpdateTourSchema),
    (c) => {
      const { id } = c.req.valid("param");
      const tour = tourRepo.update(id, c.req.valid("json"));
      if (!tour) throw tourNotFound(id);
      return c.json(toPublic(tour));
    }
  )

  // DELETE /tours/:id
  .delete("/:id", validate("param", TourParamsSchema), (c) => {
    const { id } = c.req.valid("param");
    if (!tourRepo.remove(id)) throw tourNotFound(id);
    return c.body(null, 204);
  });