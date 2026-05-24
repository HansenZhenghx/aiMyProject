import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { newId } from "@/lib/utils/id";

export class ActivityLogService {
  constructor(private db: AppDatabase) {}

  async log(input: {
    projectId: string;
    entityType: string;
    entityId?: string;
    action: string;
    payload?: unknown;
  }) {
    const id = newId();
    await this.db.insert(schema.activityLogs).values({
      id,
      projectId: input.projectId,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      action: input.action,
      payloadJson: input.payload ? JSON.stringify(input.payload) : null,
      createdAt: new Date(),
    });
    return id;
  }
}
