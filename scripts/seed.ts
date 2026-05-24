import { createDbConnection } from "../src/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { seedDatabase } from "../src/lib/db/seed";

const db = createDbConnection();
migrate(db, { migrationsFolder: "./drizzle" });
const result = await seedDatabase(db);
console.log(result.seeded ? "Database seeded." : "Database already has data.");
