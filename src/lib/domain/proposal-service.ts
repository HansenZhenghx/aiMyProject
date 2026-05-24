import { eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import {
  proposalItemSchema,
  type ProposalItem,
} from "@/lib/ai/schemas/proposal-items";
import {
  meetingExtractionEntrySchema,
  meetingExtractionSchema,
  type MeetingExtractionEntry,
} from "@/lib/ai/schemas/meeting-extraction";
import { newId } from "@/lib/utils/id";

export type ProposalRow = typeof schema.aiProposals.$inferSelect;

function normalizeEntries(
  items: ProposalItem[] | MeetingExtractionEntry[],
): MeetingExtractionEntry[] {
  return items.map((entry) =>
    "item" in entry ? entry : { item: entry },
  );
}

function parseStoredEntries(itemsJson: string): MeetingExtractionEntry[] {
  const raw = JSON.parse(itemsJson) as unknown;
  const arr = Array.isArray(raw) ? raw : [];
  return arr.map((r) =>
    r && typeof r === "object" && "item" in r
      ? meetingExtractionEntrySchema.parse(r)
      : { item: proposalItemSchema.parse(r) },
  );
}

export class ProposalService {
  constructor(private db: AppDatabase) {}

  parseItems(row: ProposalRow): ProposalItem[] {
    return parseStoredEntries(row.itemsJson).map((e) => e.item);
  }

  parseEntries(row: ProposalRow): MeetingExtractionEntry[] {
    return parseStoredEntries(row.itemsJson);
  }

  getAppliedIndexes(row: ProposalRow): number[] {
    if (!row.appliedIndexesJson) return [];
    return JSON.parse(row.appliedIndexesJson) as number[];
  }

  async createBatch(input: {
    projectId: string;
    items: ProposalItem[] | MeetingExtractionEntry[];
    sourceLabel?: string;
    meetingId?: string;
  }) {
    const entries = normalizeEntries(input.items);
    meetingExtractionSchema.parse({ items: entries });
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.aiProposals).values({
      id,
      batchId: id,
      projectId: input.projectId,
      meetingId: input.meetingId ?? null,
      sourceLabel: input.sourceLabel ?? null,
      itemsJson: JSON.stringify(entries),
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

  async ignore(id: string) {
    await this.db
      .update(schema.aiProposals)
      .set({ status: "ignored" })
      .where(eq(schema.aiProposals.id, id));
  }
}
