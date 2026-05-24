export const DEMO_PROJECT_ID = "proj-demo-a";

export interface MockProject {
  id: string;
  name: string;
  description: string;
  group: "工作" | "个人" | "副业";
  color: string;
  pendingProposals: number;
}

export const mockProjects: MockProject[] = [
  {
    id: "proj-demo-a",
    name: "客户 A 交付项目",
    description: "对外交付 · 多人协作同步",
    group: "工作",
    color: "bg-blue-500",
    pendingProposals: 3,
  },
  {
    id: "proj-demo-b",
    name: "内部平台建设",
    description: "公司内部系统迭代",
    group: "工作",
    color: "bg-violet-500",
    pendingProposals: 1,
  },
  {
    id: "proj-demo-c",
    name: "个人学习计划",
    description: "认证与读书笔记",
    group: "个人",
    color: "bg-emerald-500",
    pendingProposals: 0,
  },
];

/** @deprecated use getProject() */
export const mockProject = mockProjects[0]!;

export function getProject(id: string): MockProject | undefined {
  return mockProjects.find((p) => p.id === id);
}

export type TaskStatus = "backlog" | "todo" | "in_progress" | "done";

export interface MockTask {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: "low" | "normal" | "high" | "urgent";
  dueDate: string;
  assignee: string;
}

export const mockTasks: MockTask[] = [
  {
    id: "t1",
    projectId: "proj-demo-a",
    title: "完成接口联调",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-05-25",
    assignee: "张三",
  },
  {
    id: "t2",
    projectId: "proj-demo-a",
    title: "整理会议纪要",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-26",
    assignee: "我",
  },
  {
    id: "t3",
    projectId: "proj-demo-a",
    title: "评审 UI 原型",
    status: "todo",
    priority: "high",
    dueDate: "2026-05-24",
    assignee: "李四",
  },
  {
    id: "t4",
    projectId: "proj-demo-a",
    title: "需求澄清文档",
    status: "backlog",
    priority: "normal",
    dueDate: "2026-05-30",
    assignee: "我",
  },
  {
    id: "t5",
    projectId: "proj-demo-b",
    title: "权限模块重构方案",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-05-24",
    assignee: "我",
  },
  {
    id: "t6",
    projectId: "proj-demo-b",
    title: "编写集成测试",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-28",
    assignee: "我",
  },
  {
    id: "t7",
    projectId: "proj-demo-b",
    title: "数据库迁移脚本",
    status: "backlog",
    priority: "normal",
    dueDate: "2026-06-01",
    assignee: "王五",
  },
  {
    id: "t8",
    projectId: "proj-demo-c",
    title: "完成 Kubernetes 章节",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-24",
    assignee: "我",
  },
  {
    id: "t9",
    projectId: "proj-demo-c",
    title: "整理 Obsidian 读书笔记",
    status: "in_progress",
    priority: "low",
    dueDate: "2026-05-27",
    assignee: "我",
  },
  {
    id: "t10",
    projectId: "proj-demo-a",
    title: "上线检查清单",
    status: "done",
    priority: "normal",
    dueDate: "2026-05-20",
    assignee: "我",
  },
];

export function getTasksByProject(projectId: string): MockTask[] {
  return mockTasks.filter((t) => t.projectId === projectId);
}

export function getFocusTasksAcrossProjects(today: string) {
  return mockTasks
    .filter((t) => t.status !== "done" && t.dueDate <= today)
    .map((t) => ({
      ...t,
      project: getProject(t.projectId)!,
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export interface MockGoal {
  id: string;
  projectId: string;
  title: string;
  progress: number;
  criteria: string;
}

export const mockGoals: MockGoal[] = [
  {
    id: "g1",
    projectId: "proj-demo-a",
    title: "Q2 完成核心模块交付",
    progress: 62,
    criteria: "三大模块通过 UAT",
  },
  {
    id: "g2",
    projectId: "proj-demo-a",
    title: "客户满意度 ≥ 4.5",
    progress: 40,
    criteria: "季度调研问卷",
  },
  {
    id: "g3",
    projectId: "proj-demo-b",
    title: "平台可用性 99.9%",
    progress: 55,
    criteria: "连续 30 天监控达标",
  },
  {
    id: "g4",
    projectId: "proj-demo-c",
    title: "5 月底前通过 CKA 模拟考",
    progress: 30,
    criteria: "模拟考 ≥ 80 分",
  },
];

export function getGoalsByProject(projectId: string): MockGoal[] {
  return mockGoals.filter((g) => g.projectId === projectId);
}

export interface MockMeeting {
  id: string;
  projectId: string;
  title: string;
  heldAt: string;
  hasPdf: boolean;
}

export const mockMeetings: MockMeeting[] = [
  {
    id: "m1",
    projectId: "proj-demo-a",
    title: "5/22 需求对齐会",
    heldAt: "2026-05-22",
    hasPdf: true,
  },
  {
    id: "m2",
    projectId: "proj-demo-a",
    title: "5/15 周例会",
    heldAt: "2026-05-15",
    hasPdf: false,
  },
  {
    id: "m3",
    projectId: "proj-demo-b",
    title: "5/20 架构评审",
    heldAt: "2026-05-20",
    hasPdf: true,
  },
];

export function getMeetingsByProject(projectId: string): MockMeeting[] {
  return mockMeetings.filter((m) => m.projectId === projectId);
}

export const mockProposalItems = [
  {
    index: 0,
    type: "new_task",
    title: "跟进合同签署",
    confidence: 0.91,
    excerpt: "…需在下周三前完成合同签署流程（PDF 第 2 页）…",
  },
  {
    index: 1,
    type: "goal_adjustment",
    title: "Q2 目标延期至 6 月底",
    confidence: 0.78,
    excerpt: "…客户同意将里程碑 M2 推迟两周（PDF 第 3 页）…",
  },
  {
    index: 2,
    type: "knowledge",
    title: "接口鉴权采用 OAuth2",
    confidence: 0.85,
    excerpt: "…统一走公司 IdP，不再使用 API Key（PDF 第 4 页）…",
  },
];

export const mockProposalBatches = [
  {
    id: "batch-1",
    projectId: "proj-demo-a",
    projectName: "客户 A 交付项目",
    meetingTitle: "5/22 需求对齐会",
    itemCount: 3,
    createdAt: "2026-05-22 16:30",
  },
  {
    id: "batch-2",
    projectId: "proj-demo-b",
    projectName: "内部平台建设",
    meetingTitle: "5/20 架构评审",
    itemCount: 2,
    createdAt: "2026-05-20 14:00",
  },
];

export const totalPendingProposals = mockProjects.reduce(
  (n, p) => n + p.pendingProposals,
  0,
);

export interface MockKnowledge {
  id: string;
  projectId: string;
  title: string;
  entryType: string;
  tags: string[];
}

export const mockKnowledge: MockKnowledge[] = [
  {
    id: "k1",
    projectId: "proj-demo-a",
    title: "部署架构说明",
    entryType: "spec",
    tags: ["infra"],
  },
  {
    id: "k2",
    projectId: "proj-demo-a",
    title: "风险：第三方 SLA 不稳定",
    entryType: "risk",
    tags: ["risk"],
  },
  {
    id: "k3",
    projectId: "proj-demo-b",
    title: "权限模型 RBAC 设计",
    entryType: "spec",
    tags: ["auth"],
  },
];

export function getKnowledgeByProject(projectId: string): MockKnowledge[] {
  return mockKnowledge.filter((k) => k.projectId === projectId);
}

export function getProjectStats(projectId: string) {
  const tasks = getTasksByProject(projectId);
  return {
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    todo: tasks.filter((t) => t.status === "todo").length,
    overdue: tasks.filter(
      (t) => t.status !== "done" && t.dueDate < "2026-05-24",
    ).length,
    goals: getGoalsByProject(projectId),
  };
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: "待规划",
  todo: "待办",
  in_progress: "进行中",
  done: "已完成",
};

export const KANBAN_COLUMNS: TaskStatus[] = [
  "backlog",
  "todo",
  "in_progress",
  "done",
];

export const PRIORITY_COLORS: Record<MockTask["priority"], string> = {
  low: "bg-slate-400",
  normal: "bg-blue-500",
  high: "bg-amber-500",
  urgent: "bg-red-500",
};
