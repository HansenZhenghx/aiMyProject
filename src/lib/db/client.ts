import "server-only";
import { createDbConnection, type AppDatabase } from "./connection";

export type { AppDatabase };
export { createDbConnection };

let _db: AppDatabase | null = null;

export function getDb(): AppDatabase {
  if (!_db) _db = createDbConnection();
  return _db;
}
