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
}
