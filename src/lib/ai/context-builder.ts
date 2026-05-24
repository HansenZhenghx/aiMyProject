import type { AppDatabase } from "@/lib/db/connection";
import { GoalService } from "@/lib/domain/goal-service";
import { ProjectService } from "@/lib/domain/project-service";
import { ProposalService } from "@/lib/domain/proposal-service";
import { TaskService } from "@/lib/domain/task-service";

export async function buildProjectContext(db: AppDatabase, projectId: string) {
  const project = await new ProjectService(db).getById(projectId);
  if (!project) throw new Error("Project not found");

  const allTasks = await new TaskService(db).listByProject(projectId);
  const tasksSlice = allTasks.slice(0, 20);
  const goals = await new GoalService(db).listByProject(projectId);
  const pending = await new ProposalService(db).listPending();
  const pendingForProject = pending.filter((p) => p.projectId === projectId);

  const snapshot = {
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
    },
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      progress: g.progress,
      successCriteria: g.successCriteria,
    })),
    tasks: tasksSlice.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
      assignee: t.assignee,
    })),
    ...(allTasks.length > 20
      ? { tasksNote: `（仅显示前20条，共${allTasks.length}条任务）` }
      : {}),
    pendingProposalBatches: pendingForProject.length,
  };

  return JSON.stringify(snapshot, null, 2);
}
