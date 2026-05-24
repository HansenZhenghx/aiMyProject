export const DEMO_PROJECT_ID = "proj-demo";

export const mockProject = {
  id: DEMO_PROJECT_ID,
  name: "示例：客户 A 交付项目",
  description: "用于原型演示 — 数据均为 Mock",
};

export type TaskStatus = "backlog" | "todo" | "in_progress" | "done";

export interface MockTask {
  id: string;
  title: string;
  status: TaskStatus;
  priority: "low" | "normal" | "high" | "urgent";
  dueDate: string;
  assignee: string;
}

export const mockTasks: MockTask[] = [
  {
    id: "t1",
    title: "完成接口联调",
    status: "in_progress",
    priority: "high",
    dueDate: "2026-05-25",
    assignee: "张三",
  },
  {
    id: "t2",
    title: "整理会议纪要",
    status: "todo",
    priority: "normal",
    dueDate: "2026-05-26",
    assignee: "我",
  },
  {
    id: "t3",
    title: "评审 UI 原型",
    status: "todo",
    priority: "high",
    dueDate: "2026-05-24",
    assignee: "李四",
  },
  {
    id: "t4",
    title: "需求澄清文档",
    status: "backlog",
    priority: "normal",
    dueDate: "2026-05-30",
    assignee: "我",
  },
  {
    id: "t5",
    title: "部署预发环境",
    status: "backlog",
    priority: "low",
    dueDate: "2026-06-02",
    assignee: "王五",
  },
  {
    id: "t6",
    title: "上线检查清单",
    status: "done",
    priority: "normal",
    dueDate: "2026-05-20",
    assignee: "我",
  },
  {
    id: "t7",
    title: "安全扫描报告",
    status: "done",
    priority: "high",
    dueDate: "2026-05-18",
    assignee: "张三",
  },
];

export const mockGoals = [
  {
    id: "g1",
    title: "Q2 完成核心模块交付",
    progress: 62,
    criteria: "三大模块通过 UAT",
  },
  {
    id: "g2",
    title: "客户满意度 ≥ 4.5",
    progress: 40,
    criteria: "季度调研问卷",
  },
];

export const mockMeetings = [
  {
    id: "m1",
    title: "5/22 需求对齐会",
    heldAt: "2026-05-22",
    hasPdf: true,
  },
  {
    id: "m2",
    title: "5/15 周例会",
    heldAt: "2026-05-15",
    hasPdf: false,
  },
];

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
    projectName: mockProject.name,
    meetingTitle: "5/22 需求对齐会",
    itemCount: 3,
    createdAt: "2026-05-22 16:30",
  },
];

export const mockKnowledge = [
  {
    id: "k1",
    title: "部署架构说明",
    entryType: "spec",
    tags: ["infra"],
  },
  {
    id: "k2",
    title: "风险：第三方 SLA 不稳定",
    entryType: "risk",
    tags: ["risk"],
  },
];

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
