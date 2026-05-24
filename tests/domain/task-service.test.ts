import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDbConnection } from "@/lib/db/connection";
import { TaskService } from "@/lib/domain/task-service";
import { seedDatabase } from "@/lib/db/seed";
import path from "path";

describe("TaskService", () => {
  let service: TaskService;

  beforeEach(async () => {
    const db = createDbConnection(":memory:");
    migrate(db, {
      migrationsFolder: path.join(process.cwd(), "drizzle"),
    });
    await seedDatabase(db);
    service = new TaskService(db);
  });

  it("creates task with default backlog status", async () => {
    const task = await service.create({
      projectId: "proj-demo-a",
      title: "实现看板 API",
    });
    expect(task.title).toBe("实现看板 API");
    expect(task.status).toBe("backlog");
  });

  it("updates status for kanban drag", async () => {
    const task = await service.create({
      projectId: "proj-demo-a",
      title: "T1",
    });
    const updated = await service.updateStatus(task.id, "in_progress");
    expect(updated.status).toBe("in_progress");
  });
});
