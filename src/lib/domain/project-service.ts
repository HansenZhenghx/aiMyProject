import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { newId } from "@/lib/utils/id";

export class ProjectService {
  constructor(private db: AppDatabase) {}

  async list() {
    return this.db.select().from(schema.projects);
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, id));
    return row;
  }

  async create(input: {
    workspaceId: string;
    name: string;
    description?: string;
    groupLabel?: string;
    color?: string;
    obsidianFolder?: string;
  }) {
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.projects).values({
      id,
      workspaceId: input.workspaceId,
      name: input.name,
      description: input.description ?? null,
      groupLabel: input.groupLabel ?? "工作",
      color: input.color ?? "bg-blue-500",
      obsidianFolder: input.obsidianFolder ?? null,
      status: "active",
      createdAt: now,
    });
    return this.getById(id);
  }
}
