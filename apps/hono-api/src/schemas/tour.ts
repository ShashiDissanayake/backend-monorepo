import { z } from "zod";

// What a tour looks like when sent to clients
export const TourSchema = z.object({
  id: z.string(),
  title: z.string(),
  price: z.number(),
});
export type Tour = z.infer<typeof TourSchema>;

// URL params: id must look like T-001
export const TourParamsSchema = z.object({
  id: z.string().regex(/^T-\d{3}$/, "id must look like T-001"),
});

// Request body for creating a tour
export const CreateTourSchema = z.object({
  title: z.string().min(3).max(100),
  price: z.number().min(0),
});

// PATCH: every field optional
export const UpdateTourSchema = CreateTourSchema.partial();

// Query strings are always strings, so numbers need explicit coercion
export const TourQuerySchema = z.object({
  q: z.string().min(1).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export type TourQuery = z.infer<typeof TourQuerySchema>;