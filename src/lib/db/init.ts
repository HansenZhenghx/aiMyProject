import "server-only";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDbConnection } from "./connection";
import { seedDatabase } from "./seed";

let initialized = false;

export async function ensureDbReady() {
  if (initialized) return;
  const db = createDbConnection();
  migrate(db, { migrationsFolder: "./drizzle" });
  await seedDatabase(db);
  initialized = true;
}
