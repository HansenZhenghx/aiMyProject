import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { ProjectService } from "@/lib/domain/project-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/project-svc-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({
    id: "ws-1",
    name: "WS",
    createdAt: new Date(),
  });
  return new ProjectService(db);
}

describe("ProjectService", () => {
  let svc: ProjectService;
  beforeEach(async () => { svc = await setup(); });

  it("list() excludes archived projects", async () => {
    await svc.create({ name: "Active" });
    const p = await svc.create({ name: "ToArchive" });
    await svc.archive(p!.id);
    const list = await svc.list();
    expect(list.map((x) => x.name)).toContain("Active");
    expect(list.map((x) => x.name)).not.toContain("ToArchive");
  });

  it("listArchived() returns only archived projects", async () => {
    await svc.create({ name: "Active" });
    const p = await svc.create({ name: "Archived" });
    await svc.archive(p!.id);
    const archived = await svc.listArchived();
    expect(archived).toHaveLength(1);
    expect(archived[0].name).toBe("Archived");
  });

  it("restore() moves archived project back to active", async () => {
    const p = await svc.create({ name: "Project" });
    await svc.archive(p!.id);
    await svc.restore(p!.id);
    const list = await svc.list();
    expect(list.map((x) => x.name)).toContain("Project");
    const archived = await svc.listArchived();
    expect(archived).toHaveLength(0);
  });
});
