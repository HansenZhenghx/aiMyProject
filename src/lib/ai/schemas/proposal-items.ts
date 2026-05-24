import { z } from "zod";

const confidence = z.number().min(0).max(1);

export const proposalItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("new_task"),
    confidence,
    draft: z.object({
      title: z.string().min(1),
      description: z.string().optional(),
      assignee: z.string().optional(),
      dueDate: z.string().optional(),
      priority: z
        .enum(["low", "normal", "high", "urgent"])
        .catch("normal"),
    }),
  }),
  z.object({
    type: z.literal("update_task"),
    confidence,
    taskId: z.string().optional(),
    taskTitle: z.string().optional(),
    patch: z.object({
      title: z.string().optional(),
      status: z.string().optional(),
      priority: z.string().optional(),
      dueDate: z.string().optional(),
      assignee: z.string().optional(),
    }),
  }),
  z.object({
    type: z.literal("goal_adjustment"),
    confidence,
    goalId: z.string().optional(),
    patch: z.object({
      title: z.string().optional(),
      successCriteria: z.string().optional(),
      progress: z.number().min(0).max(100).optional(),
    }),
  }),
  z.object({
    type: z.literal("knowledge"),
    confidence,
    title: z.string().min(1).catch("知识条目"),
    content: z.string().min(1).catch("（内容待补充）"),
    tags: z.array(z.string()).default([]),
  }),
  z.object({
    type: z.literal("decision"),
    confidence,
    summary: z.string().min(1).catch("决策记录"),
    rationale: z.string().optional(),
  }),
  z.object({
    type: z.literal("risk"),
    confidence,
    description: z.string().min(1),
    severity: z.enum(["low", "medium", "high"]).default("medium"),
  }),
  z.object({
    type: z.literal("follow_up"),
    confidence,
    description: z.string().min(1),
    assignee: z.string().optional(),
    dueDate: z.string().optional(),
  }),
]);

export const proposalBatchSchema = z.object({
  items: z.array(proposalItemSchema).min(1),
});

export type ProposalItem = z.infer<typeof proposalItemSchema>;
export type ProposalBatch = z.infer<typeof proposalBatchSchema>;

export function proposalItemTitle(item: ProposalItem): string {
  switch (item.type) {
    case "new_task":
      return item.draft.title;
    case "update_task":
      return item.patch.title ?? item.taskTitle ?? "更新任务";
    case "goal_adjustment":
      return item.patch.title ?? "调整目标";
    case "knowledge":
      return item.title;
    case "decision":
      return item.summary;
    case "risk":
      return item.description;
    case "follow_up":
      return item.description;
    default:
      return "提案条目";
  }
}
