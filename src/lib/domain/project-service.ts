import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { DEFAULT_WORKSPACE_ID } from "@/lib/constants/workspace";
import { newId } from "@/lib/utils/id";

export class ProjectService {
  constructor(private db: AppDatabase) {}

  async resolveWorkspaceId(): Promise<string> {
    const [existing] = await this.db
      .select()
      .from(schema.workspaces)
      .limit(1);
    if (existing) return existing.id;

    const now = new Date();
    await this.db.insert(schema.workspaces).values({
      id: DEFAULT_WORKSPACE_ID,
      name: "默认工作区",
      createdAt: now,
    });
    return DEFAULT_WORKSPACE_ID;
  }

  async list() {
    return this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.status, "active"));
  }

  async listArchived() {
    return this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.status, "archived"));
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, id));
    return row;
  }

  async archive(id: string) {
    await this.db
      .update(schema.projects)
      .set({ status: "archived" })
      .where(eq(schema.projects.id, id));
  }

  async restore(id: string) {
    await this.db
      .update(schema.projects)
      .set({ status: "active" })
      .where(eq(schema.projects.id, id));
  }

  async create(input: {
    workspaceId?: string;
    name: string;
    description?: string;
    groupLabel?: string;
    color?: string;
    obsidianFolder?: string;
  }) {
    const workspaceId =
      input.workspaceId ?? (await this.resolveWorkspaceId());
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.projects).values({
      id,
      workspaceId,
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
