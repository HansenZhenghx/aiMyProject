import { eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import {
  proposalBatchSchema,
  type ProposalItem,
} from "@/lib/ai/schemas/proposal-items";
import { newId } from "@/lib/utils/id";

export type ProposalRow = typeof schema.aiProposals.$inferSelect;

export class ProposalService {
  constructor(private db: AppDatabase) {}

  parseItems(row: ProposalRow): ProposalItem[] {
    const parsed = JSON.parse(row.itemsJson) as unknown;
    const items = Array.isArray(parsed) ? parsed : [];
    return proposalBatchSchema.parse({ items }).items;
  }

  getAppliedIndexes(row: ProposalRow): number[] {
    if (!row.appliedIndexesJson) return [];
    return JSON.parse(row.appliedIndexesJson) as number[];
  }

  async createBatch(input: {
    projectId: string;
    items: ProposalItem[];
    sourceLabel?: string;
    meetingId?: string;
  }) {
    const validated = proposalBatchSchema.parse({ items: input.items });
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.aiProposals).values({
      id,
      batchId: id,
      projectId: input.projectId,
      meetingId: input.meetingId ?? null,
      sourceLabel: input.sourceLabel ?? null,
      itemsJson: JSON.stringify(validated.items),
      appliedIndexesJson: JSON.stringify([]),
      status: "pending",
      createdAt: now,
    });
    const [row] = await this.db
      .select()
      .from(schema.aiProposals)
      .where(eq(schema.aiProposals.id, id));
    return row!;
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.aiProposals)
      .where(eq(schema.aiProposals.id, id));
    return row;
  }

  async listPending() {
    return this.db
      .select()
      .from(schema.aiProposals)
      .where(inArray(schema.aiProposals.status, ["pending", "partial"]));
  }

  async updateAfterApply(
    id: string,
    appliedIndexes: number[],
    totalItems: number,
  ) {
    const status =
      appliedIndexes.length >= totalItems
        ? "applied"
        : appliedIndexes.length > 0
          ? "partial"
          : "pending";
    await this.db
      .update(schema.aiProposals)
      .set({
        appliedIndexesJson: JSON.stringify(appliedIndexes),
        status,
        ...(status === "applied" ? { appliedAt: new Date() } : {}),
      })
      .where(eq(schema.aiProposals.id, id));
  }
}
