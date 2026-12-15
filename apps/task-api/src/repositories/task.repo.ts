import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { tasksTable } from "../db/schema.js";
import type { CreateTaskInput, Task, TaskQuery, UpdateTaskInput } from "../schemas/task.js";

type Row = typeof tasksTable.$inferSelect;

const toTask = (row: Row): Task => ({
  id: row.id,
  title: row.title,
  description: row.description,
  status: row.status,
  dueDate: row.dueDate,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

// Every query is scoped to the owner: a user can never touch another user's tasks
const ownTask = (ownerId: string, id: string) =>
  and(eq(tasksTable.id, id), eq(tasksTable.ownerId, ownerId));

export const taskRepo = {
  async list(ownerId: string, { status, limit, offset }: TaskQuery) {
    const rows = await db
      .select()
      .from(tasksTable)
      .where(and(eq(tasksTable.ownerId, ownerId), status ? eq(tasksTable.status, status) : undefined))
      .orderBy(desc(tasksTable.createdAt))
      .limit(limit)
      .offset(offset);
    return rows.map(toTask);
  },

  async findById(ownerId: string, id: string) {
    const [row] = await db.select().from(tasksTable).where(ownTask(ownerId, id));
    return row ? toTask(row) : undefined;
  },

  async create(ownerId: string, data: CreateTaskInput) {
    const [row] = await db
      .insert(tasksTable)
      .values({ ...data, ownerId })
      .returning();
    return toTask(row!);
  },

  async update(ownerId: string, id: string, data: UpdateTaskInput) {
    const [row] = await db
      .update(tasksTable)
      .set({ ...data, updatedAt: new Date() })
      .where(ownTask(ownerId, id))
      .returning();
    return row ? toTask(row) : undefined;
  },

  async remove(ownerId: string, id: string) {
    const rows = await db
      .delete(tasksTable)
      .where(ownTask(ownerId, id))
      .returning({ id: tasksTable.id });
    return rows.length > 0;
  },
};