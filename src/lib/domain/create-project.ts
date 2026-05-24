import type { AppDatabase } from "@/lib/db/connection";
import type { ProjectDraft } from "@/lib/ai/schemas/project-draft";
import { GoalService } from "@/lib/domain/goal-service";
import { ProjectService } from "@/lib/domain/project-service";
import { TaskService } from "@/lib/domain/task-service";

export type CreateProjectInput = {
  name: string;
  description?: string;
  groupLabel?: string;
  color?: string;
  obsidianFolder?: string;
  goals?: ProjectDraft["goals"];
  starterTasks?: ProjectDraft["starterTasks"];
};

export async function createProjectWithExtras(
  db: AppDatabase,
  input: CreateProjectInput,
) {
  const project = await new ProjectService(db).create({
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    groupLabel: input.groupLabel,
    color: input.color,
    obsidianFolder: input.obsidianFolder?.trim() || undefined,
  });

  if (!project) throw new Error("Create project failed");

  let goalsCreated = 0;
  let tasksCreated = 0;

  if (input.goals?.length) {
    const goalService = new GoalService(db);
    for (const g of input.goals) {
      await goalService.create({
        projectId: project.id,
        title: g.title,
        successCriteria: g.successCriteria,
        progress: g.progress,
      });
      goalsCreated++;
    }
  }

  if (input.starterTasks?.length) {
    const taskService = new TaskService(db);
    for (const t of input.starterTasks) {
      await taskService.create({
        projectId: project.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        assignee: t.assignee,
      });
      tasksCreated++;
    }
  }

  return { project, goalsCreated, tasksCreated };
}
