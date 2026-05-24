/**
 * Tests for the goals API route handlers via the GoalService layer.
 * Mirrors the established project testing pattern: unique temp DB per test suite,
 * workspace + project seeded before each test.
 */
import { describe, it, expect } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { GoalService } from "@/lib/domain/goal-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/goals-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({
    id: "ws-1",
    name: "Test WS",
    createdAt: new Date(),
  });
  await db.insert(schema.projects).values({
    id: "proj-1",
    workspaceId: "ws-1",
    name: "Test Project",
    groupLabel: "工作",
    color: "bg-blue-500",
    status: "active",
    createdAt: new Date(),
  });
  return { db, goalSvc: new GoalService(db) };
}

describe("GET /api/projects/[id]/goals — listByProject", () => {
  it("returns an empty array when no goals exist", async () => {
    const { goalSvc } = await setup();
    const goals = await goalSvc.listByProject("proj-1");
    expect(goals).toEqual([]);
  });

  it("returns all goals for a project", async () => {
    const { goalSvc } = await setup();
    await goalSvc.create({ projectId: "proj-1", title: "Goal A" });
    await goalSvc.create({ projectId: "proj-1", title: "Goal B" });
    const goals = await goalSvc.listByProject("proj-1");
    expect(goals).toHaveLength(2);
    expect(goals.map((g) => g.title)).toContain("Goal A");
    expect(goals.map((g) => g.title)).toContain("Goal B");
  });
});

describe("POST /api/projects/[id]/goals — create goal", () => {
  it("creates a goal with title only and defaults progress to 0", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "New goal" });
    expect(goal.title).toBe("New goal");
    expect(goal.projectId).toBe("proj-1");
    expect(goal.progress).toBe(0);
    expect(goal.successCriteria).toBeNull();
    expect(goal.status).toBe("active");
    expect(typeof goal.id).toBe("string");
  });

  it("creates a goal with successCriteria", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({
      projectId: "proj-1",
      title: "Ship v2",
      successCriteria: "All tests pass",
    });
    expect(goal.successCriteria).toBe("All tests pass");
  });

  it("created goal appears in listByProject", async () => {
    const { goalSvc } = await setup();
    const created = await goalSvc.create({ projectId: "proj-1", title: "New goal" });
    const list = await goalSvc.listByProject("proj-1");
    expect(list.find((g) => g.id === created.id)).toBeDefined();
  });
});

describe("PATCH /api/goals/[id] — update progress", () => {
  it("updates progress to 75", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "Milestone" });
    const updated = await goalSvc.update(goal.id, { progress: 75 });
    expect(updated?.progress).toBe(75);
  });

  it("updates title and successCriteria independently", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "Original" });
    const updated = await goalSvc.update(goal.id, {
      title: "Updated",
      successCriteria: "New criteria",
    });
    expect(updated?.title).toBe("Updated");
    expect(updated?.successCriteria).toBe("New criteria");
    expect(updated?.progress).toBe(0); // unchanged
  });

  it("returns undefined for a non-existent goal id", async () => {
    const { goalSvc } = await setup();
    const result = await goalSvc.update("non-existent-id", { progress: 50 });
    expect(result).toBeUndefined();
  });
});

describe("DELETE /api/goals/[id] — remove goal", () => {
  it("removes the goal from the list", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "To delete" });
    await goalSvc.delete(goal.id);
    const list = await goalSvc.listByProject("proj-1");
    expect(list.find((g) => g.id === goal.id)).toBeUndefined();
  });

  it("does not affect other goals when one is deleted", async () => {
    const { goalSvc } = await setup();
    const g1 = await goalSvc.create({ projectId: "proj-1", title: "Keep me" });
    const g2 = await goalSvc.create({ projectId: "proj-1", title: "Delete me" });
    await goalSvc.delete(g2.id);
    const list = await goalSvc.listByProject("proj-1");
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(g1.id);
  });

  it("is idempotent — deleting twice does not throw", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "Goal" });
    await goalSvc.delete(goal.id);
    await expect(goalSvc.delete(goal.id)).resolves.toBeUndefined();
  });
});
