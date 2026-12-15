import { date, index, pgEnum, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: uuid().primaryKey().defaultRandom(),
  // unique: the database itself blocks duplicate emails
  email: varchar({ length: 254 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const taskStatus = pgEnum("task_status", ["todo", "in_progress", "done"]);

export const tasksTable = pgTable(
  "tasks",
  {
    id: uuid().primaryKey().defaultRandom(),
    // Every task belongs to a user; deleting the user deletes their tasks
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    title: varchar({ length: 200 }).notNull(),
    description: text().notNull().default(""),
    status: taskStatus().notNull().default("todo"),
    dueDate: date("due_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // Index: "all tasks of user X" stays fast as the table grows
  (t) => [index("tasks_owner_id_idx").on(t.ownerId)]
);