import { count } from "drizzle-orm";
import type { AppDatabase } from "./connection";
import * as schema from "./schema";
import { newId } from "@/lib/utils/id";

const WORKSPACE_ID = "ws-default";

const SEED_PROJECTS = [
  {
    id: "proj-demo-a",
    name: "客户 A 交付项目",
    description: "对外交付 · 多人协作同步",
    groupLabel: "工作",
    color: "bg-blue-500",
    obsidianFolder: "Projects/客户A/",
  },
  {
    id: "proj-demo-b",
    name: "内部平台建设",
    description: "公司内部系统迭代",
    groupLabel: "工作",
    color: "bg-violet-500",
    obsidianFolder: "Projects/内部平台/",
  },
  {
    id: "proj-demo-c",
    name: "个人学习计划",
    description: "认证与读书笔记",
    groupLabel: "个人",
    color: "bg-emerald-500",
    obsidianFolder: "Learning/CKA/",
  },
];

const SEED_TASKS = [
  {
    projectId: "proj-demo-a",
    title: "完成接口联调",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-05-25",
    assignee: "张三",
  },
  {
    projectId: "proj-demo-a",
    title: "整理会议纪要",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-26",
    assignee: "我",
  },
  {
    projectId: "proj-demo-a",
    title: "评审 UI 原型",
    status: "todo",
    priority: "high",
    dueDate: "2026-05-24",
    assignee: "李四",
  },
  {
    projectId: "proj-demo-b",
    title: "权限模块重构方案",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-05-24",
    assignee: "我",
  },
  {
    projectId: "proj-demo-c",
    title: "完成 Kubernetes 章节",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-24",
    assignee: "我",
  },
];

const SEED_GOALS = [
  {
    projectId: "proj-demo-a",
    title: "Q2 完成核心模块交付",
    progress: 62,
    successCriteria: "三大模块通过 UAT",
  },
  {
    projectId: "proj-demo-b",
    title: "平台可用性 99.9%",
    progress: 55,
    successCriteria: "连续 30 天监控达标",
  },
  {
    projectId: "proj-demo-c",
    title: "5 月底前通过 CKA 模拟考",
    progress: 30,
    successCriteria: "模拟考 ≥ 80 分",
  },
];

export async function seedDatabase(db: AppDatabase) {
  const [{ value: projectCount }] = await db
    .select({ value: count() })
    .from(schema.projects);

  if (projectCount > 0) return { seeded: false };

  const now = new Date();
  await db.insert(schema.workspaces).values({
    id: WORKSPACE_ID,
    name: "默认工作区",
    createdAt: now,
  });

  for (const p of SEED_PROJECTS) {
    await db.insert(schema.projects).values({
      ...p,
      workspaceId: WORKSPACE_ID,
      status: "active",
      createdAt: now,
    });
  }

  for (const t of SEED_TASKS) {
    await db.insert(schema.tasks).values({
      id: newId(),
      ...t,
      sortOrder: 0,
      createdAt: now,
    });
  }

  for (const g of SEED_GOALS) {
    await db.insert(schema.goals).values({
      id: newId(),
      ...g,
      status: "active",
    });
  }

  await seedProposalsIfEmpty(db);
  return { seeded: true };
}

export async function seedMeetingsIfEmpty(db: AppDatabase) {
  const [{ value: meetingCount }] = await db
    .select({ value: count() })
    .from(schema.meetings);

  if (meetingCount > 0) return;

  const now = new Date();
  await db.insert(schema.meetings).values({
    id: "meet-seed-a",
    projectId: "proj-demo-a",
    title: "5/22 需求对齐会（示例）",
    heldAt: "2026-05-22",
    rawNotesMarkdown:
      "- 跟进合同签署\n- Q2 目标延期讨论\n- 接口鉴权统一 OAuth2",
    extractionStatus: "none",
    createdAt: now,
  });
}

export async function seedProposalsIfEmpty(db: AppDatabase) {
  const [{ value: proposalCount }] = await db
    .select({ value: count() })
    .from(schema.aiProposals);

  if (proposalCount > 0) return;

  const now = new Date();
  const itemsA = [
    {
      type: "new_task" as const,
      confidence: 0.91,
      draft: {
        title: "跟进合同签署",
        assignee: "张三",
        dueDate: "2026-05-28",
        priority: "high" as const,
      },
    },
    {
      type: "goal_adjustment" as const,
      confidence: 0.78,
      patch: { progress: 55 },
    },
    {
      type: "knowledge" as const,
      confidence: 0.85,
      title: "接口鉴权采用 OAuth2",
      content: "统一走公司 IdP，不再使用 API Key。",
      tags: ["auth"],
    },
  ];

  const idA = newId();
  await db.insert(schema.aiProposals).values({
    id: idA,
    batchId: idA,
    projectId: "proj-demo-a",
    sourceLabel: "5/22 需求对齐会（示例）",
    itemsJson: JSON.stringify(itemsA),
    appliedIndexesJson: JSON.stringify([]),
    status: "pending",
    createdAt: now,
  });

  const itemsB = [
    {
      type: "new_task" as const,
      confidence: 0.88,
      draft: {
        title: "补充权限集成测试用例",
        priority: "normal" as const,
      },
    },
  ];

  const idB = newId();
  await db.insert(schema.aiProposals).values({
    id: idB,
    batchId: idB,
    projectId: "proj-demo-b",
    sourceLabel: "5/20 架构评审（示例）",
    itemsJson: JSON.stringify(itemsB),
    appliedIndexesJson: JSON.stringify([]),
    status: "pending",
    createdAt: now,
  });
}
