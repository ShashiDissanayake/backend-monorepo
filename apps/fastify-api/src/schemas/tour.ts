import Type from "typebox";

// What a tour looks like when sent to clients
export const TourSchema = Type.Object({
  id: Type.String(),
  title: Type.String(),
  price: Type.Number(),
});

// TypeScript type generated from the schema (like z.infer)
export type Tour = Type.Static<typeof TourSchema>;

// URL params: id must look like T-001
export const TourParamsSchema = Type.Object({
  id: Type.String({ pattern: "^T-\\d{3}$" }),
});

// Request body for creating a tour
export const CreateTourSchema = Type.Object({
  title: Type.String({ minLength: 3, maxLength: 100 }),
  price: Type.Number({ minimum: 0 }),
});

// Request body for PATCH: every field is optional
export const UpdateTourSchema = Type.Partial(CreateTourSchema);

// Query string for GET /tours?q=ella&maxPrice=20000&limit=5
export const TourQuerySchema = Type.Object({
  q: Type.Optional(Type.String({ minLength: 1 })),
  maxPrice: Type.Optional(Type.Number({ minimum: 0 })),
  limit: Type.Integer({ minimum: 1, maximum: 50, default: 10 }),
});

export type TourQuery = Type.Static<typeof TourQuerySchema>;