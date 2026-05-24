import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

function resolveDbPath(): string {
  const url = process.env.DATABASE_URL ?? "file:./data/pm.db";
  return url.startsWith("file:") ? url.slice(5) : url;
}

export function createDbConnection(dbPath?: string) {
  const resolved = dbPath ?? resolveDbPath();
  const absolute = path.isAbsolute(resolved)
    ? resolved
    : path.join(process.cwd(), resolved);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  const sqlite = new Database(absolute);
  sqlite.pragma("journal_mode = WAL");
  return drizzle(sqlite, { schema });
}

export type AppDatabase = ReturnType<typeof createDbConnection>;
