import { z } from "zod";

export const projectDraftSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional(),
  groupLabel: z.enum(["工作", "个人", "副业"]),
  color: z.string().min(1),
  obsidianFolder: z.string().max(200).optional(),
  goals: z
    .array(
      z.object({
        title: z.string().min(1),
        successCriteria: z.string().optional(),
        progress: z.number().min(0).max(100).default(0),
      }),
    )
    .max(5)
    .optional(),
  starterTasks: z
    .array(
      z.object({
        title: z.string().min(1),
        status: z
          .enum(["backlog", "todo", "in_progress"])
          .default("todo"),
        priority: z
          .enum(["low", "normal", "high", "urgent"])
          .default("normal"),
        dueDate: z.string().optional(),
        assignee: z.string().optional(),
      }),
    )
    .max(8)
    .optional(),
  aiNote: z.string().optional(),
});

export type ProjectDraft = z.infer<typeof projectDraftSchema>;
