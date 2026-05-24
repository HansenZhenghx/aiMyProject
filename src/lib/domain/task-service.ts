import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { newId } from "@/lib/utils/id";

export class TaskService {
  constructor(private db: AppDatabase) {}

  async create(input: {
    projectId: string;
    title: string;
    description?: string;
    priority?: string;
    assignee?: string;
    dueDate?: string;
    parentId?: string;
    milestoneId?: string;
    status?: string;
  }) {
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.tasks).values({
      id,
      projectId: input.projectId,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? "normal",
      assignee: input.assignee ?? null,
      dueDate: input.dueDate ?? null,
      parentId: input.parentId ?? null,
      milestoneId: input.milestoneId ?? null,
      status: input.status ?? "backlog",
      sortOrder: 0,
      createdAt: now,
    });
    const [row] = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id));
    return row!;
  }

  async updateStatus(id: string, status: string) {
    await this.db
      .update(schema.tasks)
      .set({ status })
      .where(eq(schema.tasks.id, id));
    const [row] = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id));
    return row!;
  }

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.projectId, projectId));
  }

  async listFocusTasks(dueBefore: string) {
    const rows = await this.db.select().from(schema.tasks);
    return rows.filter(
      (t) => t.status !== "done" && t.dueDate && t.dueDate <= dueBefore,
    );
  }

  async update(
    id: string,
    patch: {
      title?: string;
      status?: string;
      priority?: string;
      dueDate?: string | null;
      assignee?: string | null;
      description?: string | null;
    },
  ) {
    await this.db.update(schema.tasks).set(patch).where(eq(schema.tasks.id, id));
    const [row] = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id));
    return row;
  }

  async delete(id: string) {
    await this.db.delete(schema.tasks).where(eq(schema.tasks.id, id));
  }

  async findByTitle(projectId: string, title: string) {
    const rows = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.projectId, projectId));
    return rows.find((t) => t.title === title);
  }
}
