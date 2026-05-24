import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { seedDatabase } from "@/lib/db/seed";
import { ProposalService } from "@/lib/domain/proposal-service";
import { TaskService } from "@/lib/domain/task-service";
import { applyProposalItems } from "@/lib/domain/apply-proposal";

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
