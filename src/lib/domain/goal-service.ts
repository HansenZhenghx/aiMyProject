import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";

export class GoalService {
  constructor(private db: AppDatabase) {}

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.goals)
      .where(eq(schema.goals.projectId, projectId));
  }

  async update(
    id: string,
    patch: {
      title?: string;
      successCriteria?: string;
      progress?: number;
    },
  ) {
    await this.db.update(schema.goals).set(patch).where(eq(schema.goals.id, id));
    const [row] = await this.db
      .select()
      .from(schema.goals)
      .where(eq(schema.goals.id, id));
    return row;
  }

  async findFirstByProject(projectId: string) {
    const [row] = await this.db
      .select()
      .from(schema.goals)
      .where(eq(schema.goals.projectId, projectId))
      .limit(1);
    return row;
  }
}
