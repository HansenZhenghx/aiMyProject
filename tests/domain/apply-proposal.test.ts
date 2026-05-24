import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { seedDatabase } from "@/lib/db/seed";
import { ProposalService } from "@/lib/domain/proposal-service";
import { TaskService } from "@/lib/domain/task-service";
import { applyProposalItems } from "@/lib/domain/apply-proposal";
import * as schema from "@/lib/db/schema";

async function setupTestProject() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const tmpPath = `/tmp/apply-proposal-test-${uid}.db`;
  const db = createDbConnection(tmpPath);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({
    id: "ws-test",
    name: "Test Workspace",
    createdAt: new Date(),
  });
  await db.insert(schema.projects).values({
    id: "proj-test",
    workspaceId: "ws-test",
    name: "Test Project",
    groupLabel: "工作",
    color: "bg-blue-500",
    status: "active",
    createdAt: new Date(),
  });
  return { db, projectId: "proj-test" };
}

describe("applyProposalItems", () => {
  let db: ReturnType<typeof createDbConnection>;

  beforeEach(async () => {
    db = createDbConnection(":memory:");
    migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    await seedDatabase(db);
  });

  it("applies new_task item and creates task", async () => {
    const proposalService = new ProposalService(db);
    const batch = await proposalService.createBatch({
      projectId: "proj-demo-a",
      items: [
        {
          type: "new_task",
          confidence: 1,
          draft: { title: "跟进合同", priority: "high" },
        },
      ],
    });

    await applyProposalItems(db, batch.id, [0]);

    const tasks = await new TaskService(db).listByProject("proj-demo-a");
    expect(tasks.some((t) => t.title === "跟进合同")).toBe(true);

    const updated = await proposalService.getById(batch.id);
    expect(updated?.status).toBe("applied");
  });
});

describe("applyProposalItems – B1: update_task not found does not abort batch", () => {
  it("continues applying remaining items when update_task target is missing", async () => {
    const { db, projectId } = await setupTestProject();
    const proposalService = new ProposalService(db);
    const row = await proposalService.createBatch({
      projectId,
      items: [
        {
          type: "update_task",
          confidence: 0.9,
          taskId: "non-existent-task-id",
          patch: { title: "Updated" },
        },
        {
          type: "new_task",
          confidence: 0.9,
          draft: { title: "新任务", priority: "normal" },
        },
      ],
    });

    const result = await applyProposalItems(db, row.id, [0, 1]);

    expect(result.applied).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.index).toBe(0);
  });
});

describe("applyProposalItems – B2: goal_adjustment without goalId throws clearly", () => {
  it("throws with clear message when goalId is absent", async () => {
    const { db, projectId } = await setupTestProject();
    const proposalService = new ProposalService(db);
    const row = await proposalService.createBatch({
      projectId,
      items: [
        {
          type: "goal_adjustment",
          confidence: 0.8,
          patch: { title: "新目标名" },
        },
      ],
    });

    const result = await applyProposalItems(db, row.id, [0]);
    expect(result.errors[0]?.message).toMatch(/goalId/);
  });
});
