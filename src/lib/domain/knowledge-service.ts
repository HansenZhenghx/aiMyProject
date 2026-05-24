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

  async createWithObsidian(input: {
    projectId: string;
    title: string;
    content: string;
    entryType: string;
    tags: string[];
    sourceNoteId?: string;
    obsidianFolder: string;
    vaultPath: string;
  }): Promise<typeof schema.knowledgeEntries.$inferSelect> {
    const id = newId();
    const now = new Date();

    const slug =
      input.title
        .trim()
        .slice(0, 40)
        .replace(/[^\w一-龥-]+/g, "-")
        .replace(/-+/g, "-") || "knowledge";

    const bridge = new (await import("@/lib/adapters/obsidian-bridge")).ObsidianBridge(
      input.vaultPath,
    );

    const relativePath = bridge.writeKnowledgeEntry({
      projectFolder: input.obsidianFolder,
      knowledgeId: id,
      slug,
      frontmatter: {
        pm_knowledge_id: id,
        pm_project_id: input.projectId,
        pm_source_note_id: input.sourceNoteId ?? null,
        pm_type: input.entryType,
        tags: input.tags,
        pm_created: now.toISOString(),
      },
      body: `# ${input.title}\n\n${input.content}`,
    });

    await this.db.insert(schema.knowledgeEntries).values({
      id,
      projectId: input.projectId,
      meetingId: null,
      title: input.title,
      content: input.content,
      entryType: input.entryType,
      tagsJson: input.tags.length ? JSON.stringify(input.tags) : null,
      createdAt: now,
      obsidianRelativePath: relativePath,
      sourceNoteId: input.sourceNoteId ?? null,
    });

    const [row] = await this.db
      .select()
      .from(schema.knowledgeEntries)
      .where(eq(schema.knowledgeEntries.id, id));
    return row!;
  }

  async listByProjectWithPaths(projectId: string) {
    return this.db
      .select()
      .from(schema.knowledgeEntries)
      .where(eq(schema.knowledgeEntries.projectId, projectId));
  }
}
