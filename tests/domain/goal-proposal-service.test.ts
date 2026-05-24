import { describe, it, expect } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { GoalService } from "@/lib/domain/goal-service";
import { ProposalService } from "@/lib/domain/proposal-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/goal-proposal-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({ id: "ws-1", name: "WS", createdAt: new Date() });
  await db.insert(schema.projects).values({
    id: "proj-1", workspaceId: "ws-1", name: "P", groupLabel: "工作",
    color: "bg-blue-500", status: "active", createdAt: new Date(),
  });
  return { db, goalSvc: new GoalService(db), proposalSvc: new ProposalService(db) };
}

describe("GoalService.delete", () => {
  it("removes the goal", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "G1" });
    await goalSvc.delete(goal.id);
    const list = await goalSvc.listByProject("proj-1");
    expect(list).toHaveLength(0);
  });
});

describe("ProposalService.ignore", () => {
  it("sets status to ignored and removes from listPending", async () => {
    const { proposalSvc } = await setup();
    const batch = await proposalSvc.createBatch({
      projectId: "proj-1",
      items: [{ type: "new_task", confidence: 0.8, draft: { title: "T", priority: "normal" } }],
    });
    await proposalSvc.ignore(batch.id);
    const pending = await proposalSvc.listPending();
    expect(pending.find((p) => p.id === batch.id)).toBeUndefined();
  });
});
