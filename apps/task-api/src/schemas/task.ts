import Type from "typebox";

export const TaskStatus = Type.Union([
  Type.Literal("todo"),
  Type.Literal("in_progress"),
  Type.Literal("done"),
]);

// What clients receive
export const TaskSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  title: Type.String(),
  description: Type.String(),
  status: TaskStatus,
  dueDate: Type.Union([Type.String({ format: "date" }), Type.Null()]),
  createdAt: Type.String({ format: "date-time" }),
  updatedAt: Type.String({ format: "date-time" }),
});
export type Task = Type.Static<typeof TaskSchema>;

// URL params: must be a real UUID
export const TaskParamsSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
});

// POST body
export const CreateTaskSchema = Type.Object(
  {
    title: Type.String({ minLength: 1, maxLength: 200 }),
    description: Type.Optional(Type.String({ maxLength: 2000 })),
    status: Type.Optional(TaskStatus),
    dueDate: Type.Optional(Type.Union([Type.String({ format: "date" }), Type.Null()])),
  },
  { additionalProperties: false }
);
export type CreateTaskInput = Type.Static<typeof CreateTaskSchema>;

// PATCH body: every field optional
export const UpdateTaskSchema = Type.Partial(CreateTaskSchema, { additionalProperties: false });
export type UpdateTaskInput = Type.Static<typeof UpdateTaskSchema>;

// GET /tasks?status=todo&limit=20&offset=0
export const TaskQuerySchema = Type.Object({
  status: Type.Optional(TaskStatus),
  limit: Type.Integer({ minimum: 1, maximum: 100, default: 20 }),
  offset: Type.Integer({ minimum: 0, default: 0 }),
});
export type TaskQuery = Type.Static<typeof TaskQuerySchema>;