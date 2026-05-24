import type { AppDatabase } from "@/lib/db/connection";
import type { ProposalItem } from "@/lib/ai/schemas/proposal-items";
import { ActivityLogService } from "./activity-log-service";
import { GoalService } from "./goal-service";
import { KnowledgeService } from "./knowledge-service";
import { ProjectService } from "./project-service";
import { ProposalService } from "./proposal-service";
import { SettingsService } from "./settings-service";
import { TaskService } from "./task-service";

export async function applyProposalItems(
  db: AppDatabase,
  proposalId: string,
  itemIndexes: number[],
) {
  const proposalService = new ProposalService(db);
  const row = await proposalService.getById(proposalId);
  if (!row) throw new Error("Proposal not found");

  const items = proposalService.parseItems(row);
  const alreadyApplied = new Set(proposalService.getAppliedIndexes(row));
  const toApply = itemIndexes.filter(
    (i) => i >= 0 && i < items.length && !alreadyApplied.has(i),
  );

  const taskService = new TaskService(db);
  const goalService = new GoalService(db);
  const knowledgeService = new KnowledgeService(db);
  const activityLog = new ActivityLogService(db);

  const results: { index: number; entityType: string; entityId?: string }[] = [];
  const errors: { index: number; message: string }[] = [];

  for (const index of toApply) {
    const item = items[index]!;
    try {
      const result = await applyOneItem(item, row.projectId, {
        db,
        taskService,
        goalService,
        knowledgeService,
        activityLog,
      });
      results.push({ index, ...result });
    } catch (e) {
      errors.push({
        index,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const successIndexes = results.map((r) => r.index);
  const mergedApplied = [
    ...new Set([...alreadyApplied, ...successIndexes]),
  ].sort((a, b) => a - b);

  await proposalService.updateAfterApply(proposalId, mergedApplied, items.length);

  return { applied: results.length, results, errors };
}

async function applyOneItem(
  item: ProposalItem,
  projectId: string,
  deps: {
    db: AppDatabase;
    taskService: TaskService;
    goalService: GoalService;
    knowledgeService: KnowledgeService;
    activityLog: ActivityLogService;
  },
): Promise<{ entityType: string; entityId?: string }> {
  const { db, taskService, goalService, knowledgeService, activityLog } = deps;

  switch (item.type) {
    case "new_task": {
      const task = await taskService.create({
        projectId,
        title: item.draft.title,
        description: item.draft.description,
        assignee: item.draft.assignee,
        dueDate: item.draft.dueDate,
        priority: item.draft.priority,
        status: "todo",
      });
      await activityLog.log({
        projectId,
        entityType: "task",
        entityId: task.id,
        action: "proposal_applied_new_task",
        payload: item,
      });
      return { entityType: "task", entityId: task.id };
    }
    case "follow_up": {
      const task = await taskService.create({
        projectId,
        title: item.description,
        assignee: item.assignee,
        dueDate: item.dueDate,
        status: "todo",
      });
      await activityLog.log({
        projectId,
        entityType: "task",
        entityId: task.id,
        action: "proposal_applied_follow_up",
        payload: item,
      });
      return { entityType: "task", entityId: task.id };
    }
    case "update_task": {
      let task =
        item.taskId != null
          ? (await taskService.update(item.taskId, item.patch)) ?? undefined
          : undefined;
      if (!task && item.taskTitle) {
        const found = await taskService.findByTitle(projectId, item.taskTitle);
        if (found) task = await taskService.update(found.id, item.patch);
      }
      if (!task) throw new Error("update_task: 未找到目标任务（taskId 或 taskTitle 均未匹配）");
      await activityLog.log({
        projectId,
        entityType: "task",
        entityId: task.id,
        action: "proposal_applied_update_task",
        payload: item,
      });
      return { entityType: "task", entityId: task.id };
    }
    case "goal_adjustment": {
      if (item.goalId == null) {
        throw new Error(
          "goal_adjustment: 提案未包含 goalId，无法确定目标。请在 Dify Workflow 中确保输出 goalId 字段。",
        );
      }
      const goal = await goalService.update(item.goalId, item.patch);
      if (!goal) throw new Error(`goal_adjustment: 目标 ${item.goalId} 不存在`);
      await activityLog.log({
        projectId,
        entityType: "goal",
        entityId: goal.id,
        action: "proposal_applied_goal_adjustment",
        payload: item,
      });
      return { entityType: "goal", entityId: goal.id };
    }
    case "knowledge":
    case "decision":
    case "risk": {
      const title =
        item.type === "knowledge"
          ? item.title
          : item.type === "decision"
            ? item.summary
            : item.description;
      const content =
        item.type === "knowledge"
          ? item.content
          : item.type === "decision"
            ? [item.summary, item.rationale].filter(Boolean).join("\n\n")
            : `[${item.severity}] ${item.description}`;
      const entryType =
        item.type === "knowledge"
          ? "general"
          : item.type === "decision"
            ? "decision"
            : "risk";
      const tags = item.type === "knowledge" ? item.tags : [item.type];

      // Try to write to Obsidian; fall back to DB-only if vault not configured
      let entry;
      const project = await new ProjectService(db).getById(projectId);
      const vaultPath = await new SettingsService(db).getObsidianVaultPath();

      if (project?.obsidianFolder && vaultPath?.trim()) {
        entry = await knowledgeService.createWithObsidian({
          projectId,
          title,
          content,
          entryType,
          tags,
          obsidianFolder: project.obsidianFolder,
          vaultPath: vaultPath.trim(),
        });
      } else {
        entry = await knowledgeService.create({
          projectId,
          title,
          content,
          entryType,
          tags,
        });
      }

      await activityLog.log({
        projectId,
        entityType: "knowledge",
        entityId: entry.id,
        action: `proposal_applied_${item.type}`,
        payload: { title },
      });
      return { entityType: "knowledge", entityId: entry.id };
    }
    default:
      throw new Error(`Unsupported proposal type`);
  }
}
