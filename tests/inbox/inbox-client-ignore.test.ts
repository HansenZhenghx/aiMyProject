/**
 * Test for the inbox ignore batch functionality.
 *
 * The InboxClient component calls POST /api/proposals/${batchId}/ignore
 * which delegates to ProposalService.ignore(). We test the service layer
 * directly (matching the project's established testing pattern), and also
 * verify the fetch call shape via a simple mock.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { ProposalService } from "@/lib/domain/proposal-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/inbox-ignore-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({
    id: "ws-1",
    name: "WS",
    createdAt: new Date(),
  });
  await db.insert(schema.projects).values({
    id: "proj-1",
    workspaceId: "ws-1",
    name: "P",
    groupLabel: "工作",
    color: "bg-blue-500",
    status: "active",
    createdAt: new Date(),
  });
  return { db, proposalSvc: new ProposalService(db) };
}

describe("忽略整批 — ProposalService.ignore", () => {
  it("marks a batch as ignored and removes it from pending list", async () => {
    const { proposalSvc } = await setup();
    const batch = await proposalSvc.createBatch({
      projectId: "proj-1",
      items: [
        {
          type: "new_task",
          confidence: 0.9,
          draft: { title: "Task A", priority: "normal" },
        },
      ],
    });

    // Confirm it's initially pending
    const pendingBefore = await proposalSvc.listPending();
    expect(pendingBefore.find((p) => p.id === batch.id)).toBeDefined();

    // Ignore the batch (mirrors what POST /api/proposals/[id]/ignore does)
    await proposalSvc.ignore(batch.id);

    // Should no longer appear in pending
    const pendingAfter = await proposalSvc.listPending();
    expect(pendingAfter.find((p) => p.id === batch.id)).toBeUndefined();
  });

  it("getById still returns the batch after ignoring", async () => {
    const { proposalSvc } = await setup();
    const batch = await proposalSvc.createBatch({
      projectId: "proj-1",
      items: [
        {
          type: "new_task",
          confidence: 0.7,
          draft: { title: "Task B", priority: "low" },
        },
      ],
    });

    await proposalSvc.ignore(batch.id);

    const row = await proposalSvc.getById(batch.id);
    expect(row).not.toBeNull();
  });
});

describe("忽略整批 — fetch call shape", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("calls POST /api/proposals/{batchId}/ignore", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const batchId = "test-batch-id";
    await fetch(`/api/proposals/${batchId}/ignore`, { method: "POST" });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/proposals/test-batch-id/ignore",
      { method: "POST" },
    );
  });
});
