import { desc, eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { tasksTable } from "../db/schema.js";
import type { CreateTaskInput, Task, TaskQuery, UpdateTaskInput } from "../schemas/task.js";

type Row = typeof tasksTable.$inferSelect;

// Database row -> API shape (Dates become ISO strings)
const toTask = (row: Row): Task => ({
  id: row.id,
  title: row.title,
  description: row.description,
  status: row.status,
  dueDate: row.dueDate,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export const taskRepo = {
  async list({ status, limit, offset }: TaskQuery) {
    const rows = await db
      .select()
      .from(tasksTable)
      .where(status ? eq(tasksTable.status, status) : undefined)
      .orderBy(desc(tasksTable.createdAt))
      .limit(limit)
      .offset(offset);
    return rows.map(toTask);
  },

  async findById(id: string) {
    const [row] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
    return row ? toTask(row) : undefined;
  },

  async create(data: CreateTaskInput) {
    const [row] = await db.insert(tasksTable).values(data).returning();
    return toTask(row!);
  },

  async update(id: string, data: UpdateTaskInput) {
    const [row] = await db
      .update(tasksTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(tasksTable.id, id))
      .returning();
    return row ? toTask(row) : undefined;
  },

  async remove(id: string) {
    const rows = await db
      .delete(tasksTable)
      .where(eq(tasksTable.id, id))
      .returning({ id: tasksTable.id });
    return rows.length > 0;
  },
};