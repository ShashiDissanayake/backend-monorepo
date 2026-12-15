import { eq } from "drizzle-orm";
import { db } from "../db/client.js";
import { isUniqueViolation } from "../db/errors.js";
import { usersTable } from "../db/schema.js";
import { AppError } from "../errors.js";

export const userRepo = {
  async create(email: string, passwordHash: string) {
    try {
      const [row] = await db
        .insert(usersTable)
        .values({ email, passwordHash })
        .returning({ id: usersTable.id, email: usersTable.email });
      return row!;
    } catch (err) {
      // Let the database enforce uniqueness (no race between "check" and "insert")
      if (isUniqueViolation(err)) throw new AppError(409, "Email is already registered");
      throw err;
    }
  },

  // Includes the hash: only for checking a password at login
  async findByEmail(email: string) {
    const [row] = await db.select().from(usersTable).where(eq(usersTable.email, email));
    return row;
  },

  async findById(id: string) {
    const [row] = await db
      .select({ id: usersTable.id, email: usersTable.email })
      .from(usersTable)
      .where(eq(usersTable.id, id));
    return row;
  },
};