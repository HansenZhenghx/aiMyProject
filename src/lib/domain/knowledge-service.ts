import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { newId } from "@/lib/utils/id";

export class KnowledgeService {
  constructor(private db: AppDatabase) {}

  async create(input: {
    projectId: string;
    title: string;
    content: string;
    entryType?: string;
    tags?: string[];
    meetingId?: string;
  }) {
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.knowledgeEntries).values({
      id,
      projectId: input.projectId,
      meetingId: input.meetingId ?? null,
      title: input.title,
      content: input.content,
      entryType: input.entryType ?? "general",
      tagsJson: input.tags?.length ? JSON.stringify(input.tags) : null,
      createdAt: now,
    });
    const [row] = await this.db
      .select()
      .from(schema.knowledgeEntries)
      .where(eq(schema.knowledgeEntries.id, id));
    return row!;
  }

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.knowledgeEntries)
      .where(eq(schema.knowledgeEntries.projectId, projectId));
  }
}
