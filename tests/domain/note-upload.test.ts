import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/lib/db/schema";
import { NoteService } from "@/lib/domain/note-service";

function createDb() {
  const sqlite = new Database(`:memory:`);
  const db = drizzle(sqlite, { schema });
  sqlite.exec(`
    CREATE TABLE workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE projects (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT, group_label TEXT NOT NULL DEFAULT '工作', color TEXT NOT NULL DEFAULT 'bg-blue-500', status TEXT NOT NULL DEFAULT 'active', obsidian_folder TEXT, created_at INTEGER NOT NULL);
    CREATE TABLE notes (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL, sync_mode TEXT NOT NULL DEFAULT 'linked', authority TEXT NOT NULL DEFAULT 'obsidian_authoritative', obsidian_relative_path TEXT, pm_updated TEXT, created_at INTEGER NOT NULL, source_type TEXT NOT NULL DEFAULT 'manual', original_file_name TEXT, mime_type TEXT, analysis_status TEXT NOT NULL DEFAULT 'pending', obsidian_article_path TEXT);
    CREATE TABLE app_settings (key TEXT PRIMARY KEY, value_encrypted TEXT NOT NULL);
  `);
  return db;
}

describe("NoteService.listPendingAnalysis", () => {
  it("returns notes with pending analysis status", async () => {
    const db = createDb();
    db.insert(schema.notes).values({
      id: "n1", projectId: "p1", title: "Note 1",
      syncMode: "linked", authority: "obsidian_authoritative",
      analysisStatus: "pending", sourceType: "manual",
      createdAt: new Date(),
    }).run();
    db.insert(schema.notes).values({
      id: "n2", projectId: "p1", title: "Note 2",
      syncMode: "linked", authority: "obsidian_authoritative",
      analysisStatus: "done", sourceType: "manual",
      createdAt: new Date(),
    }).run();
    const service = new NoteService(db);
    const pending = await service.listPendingAnalysis("p1");
    expect(pending).toHaveLength(1);
    expect(pending[0].id).toBe("n1");
  });
});
