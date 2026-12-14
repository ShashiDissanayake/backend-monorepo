import { date, pgEnum, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

// A Postgres enum: the database itself rejects any other value
export const taskStatus = pgEnum("task_status", ["todo", "in_progress", "done"]);

export const tasksTable = pgTable("tasks", {
  // Random UUIDs: ids can't be guessed or counted like T-001, T-002...
  id: uuid().primaryKey().defaultRandom(),
  title: varchar({ length: 200 }).notNull(),
  description: text().notNull().default(""),
  status: taskStatus().notNull().default("todo"),
  dueDate: date("due_date"), // nullable, returned as "YYYY-MM-DD"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});