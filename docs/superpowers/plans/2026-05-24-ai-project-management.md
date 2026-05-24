# AI 个人工作项目管理系统 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付可本机运行的 Next.js 全栈应用，覆盖执行/规划/复盘三中心、会议 PDF→AI 提案、Obsidian 同步、飞书推送与个人微信手动分享。

**Architecture:** 单体 Next.js App Router；Domain Services 处理业务；AI 仅产出 `AIProposal`；`ObsidianBridge` / `FeishuAdapter` / `PdfExtractor` 为独立适配器。SQLite 开发，PDF 与 vault 走文件系统。

**Tech Stack:** Next.js 15, TypeScript, Drizzle ORM, SQLite, shadcn/ui, Tailwind, Vercel AI SDK, Zod, Vitest, pdf-parse, chokidar, @dnd-kit/core

**设计规格:** `docs/superpowers/specs/2026-05-24-ai-project-management-design.md`

**原型说明:** 原 v1.0 计划未包含独立原型任务；v1.1 新增 **Task P**（见下），在数据库与 API 之前交付可点击 UI，供确认信息架构与布局。

---

## 目标文件结构

```
MyProject/
├── package.json
├── drizzle.config.ts
├── vitest.config.ts
├── docker-compose.yml
├── .env.example
├── data/                          # SQLite（gitignore）
├── storage/                       # PDF 上传（gitignore）
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx               # 仪表盘
│   │   ├── projects/[id]/
│   │   │   ├── page.tsx           # 项目概览
│   │   │   ├── board/page.tsx
│   │   │   ├── goals/page.tsx
│   │   │   ├── meetings/page.tsx
│   │   │   ├── meetings/[mid]/page.tsx
│   │   │   ├── knowledge/page.tsx
│   │   │   ├── notes/page.tsx
│   │   │   └── share/page.tsx
│   │   ├── inbox/page.tsx
│   │   ├── share/preview/page.tsx # 微信 W2 预览
│   │   ├── settings/page.tsx
│   │   └── api/
│   │       ├── projects/route.ts
│   │       ├── tasks/route.ts
│   │       ├── proposals/route.ts
│   │       ├── meetings/route.ts
│   │       ├── meetings/[id]/upload/route.ts
│   │       ├── meetings/[id]/extract/route.ts
│   │       ├── ai/chat/route.ts
│   │       ├── share/route.ts
│   │       └── settings/route.ts
│   ├── components/
│   │   ├── ui/                    # shadcn
│   │   ├── kanban-board.tsx
│   │   ├── proposal-inbox.tsx
│   │   └── share-preview.tsx
│   └── lib/
│       ├── db/
│       │   ├── schema.ts
│       │   ├── index.ts
│       │   └── migrate.ts
│       ├── domain/
│       │   ├── project-service.ts
│       │   ├── task-service.ts
│       │   ├── goal-service.ts
│       │   ├── milestone-service.ts
│       │   ├── proposal-service.ts
│       │   ├── meeting-service.ts
│       │   ├── knowledge-service.ts
│       │   ├── activity-log-service.ts
│       │   └── apply-proposal.ts
│       ├── ai/
│       │   ├── schemas/meeting-extraction.ts
│       │   ├── schemas/proposal-items.ts
│       │   ├── context-builder.ts
│       │   └── orchestrator.ts
│       ├── adapters/
│       │   ├── pdf-extractor.ts
│       │   ├── obsidian-bridge.ts
│       │   └── feishu-adapter.ts
│       ├── share/
│       │   ├── templates.ts
│       │   └── share-service.ts
│       └── utils/
│           ├── id.ts
│           └── crypto-settings.ts
└── tests/
    ├── domain/
    │   ├── task-service.test.ts
    │   ├── proposal-service.test.ts
    │   └── apply-proposal.test.ts
    └── adapters/
        ├── pdf-extractor.test.ts
        └── obsidian-bridge.test.ts
```

---

# 阶段 P：可交互 UI 原型（Mock 数据，无后端）

> **目的:** 在写数据库/API 之前，用真实页面布局 + 假数据跑通主要用户路径，便于你确认「长什么样、怎么点」。  
> **依赖:** Task 0 的 Step 1–2（Next.js + shadcn 已装好）。  
> **不做的:** 真实 API、SQLite、AI 调用、文件上传（上传区仅 UI 占位）。

### Task P: 全站可点击原型

**Files:**
- Create: `src/lib/mock-data.ts`
- Create: `src/components/layout/app-shell.tsx`（侧栏 + 顶栏导航）
- Create: `src/app/page.tsx`（仪表盘 A/B/C 三栏）
- Create: `src/app/projects/[id]/page.tsx`（项目概览 + Tab 导航）
- Create: `src/app/projects/[id]/board/page.tsx`（看板四列，静态卡片不可持久化拖拽亦可）
- Create: `src/app/projects/[id]/goals/page.tsx`
- Create: `src/app/projects/[id]/meetings/page.tsx`
- Create: `src/app/projects/[id]/meetings/[mid]/page.tsx`（PDF 上传占位 + 抽取结果 mock 列表）
- Create: `src/app/projects/[id]/knowledge/page.tsx`
- Create: `src/app/projects/[id]/notes/page.tsx`（Obsidian 路径展示 mock）
- Create: `src/app/projects/[id]/share/page.tsx`
- Create: `src/app/inbox/page.tsx`（提案勾选 UI）
- Create: `src/app/share/preview/page.tsx`（微信 W2 移动端预览 + 复制按钮）
- Create: `src/app/settings/page.tsx`
- Create: `src/components/prototype-banner.tsx`（顶部「原型模式」提示条）

- [ ] **Step 1: mock-data.ts**

```typescript
export const mockProject = {
  id: "proj-demo",
  name: "示例：客户 A 交付项目",
  description: "用于原型演示",
};
export const mockTasks = [
  { id: "t1", title: "完成接口联调", status: "in_progress", priority: "high", dueDate: "2026-05-25", assignee: "张三" },
  { id: "t2", title: "整理会议纪要", status: "todo", priority: "normal", dueDate: "2026-05-26", assignee: "我" },
  // ... 每列至少 2 条
];
export const mockProposalItems = [
  { index: 0, type: "new_task", title: "跟进合同签署", confidence: 0.91, excerpt: "…第2页…" },
  { index: 1, type: "goal_adjustment", title: "Q2 目标延期至 6 月底", confidence: 0.78, excerpt: "…第3页…" },
];
```

- [ ] **Step 2: AppShell** — 导航链接：`/`、`/inbox`、`/projects/proj-demo/board|goals|meetings|knowledge|notes|share`、`/settings`；侧栏显示待审核提案数 badge（mock: 3）

- [ ] **Step 3: 仪表盘** — 三列卡片：今日执行（mockTasks 过滤）、规划概览（mock 目标 2 条）、近期复盘（mock 会议 1 条 + 跳转）

- [ ] **Step 4: 看板页** — 四列 `backlog|todo|in_progress|done`；卡片显示优先级色条、负责人、截止日期；拖拽可选（`@dnd-kit` 或静态均可，原型阶段静态即可）

- [ ] **Step 5: 会议详情** — 上传区（`<input type="file" disabled>` + 文案「原型模式」）；「模拟 AI 抽取」按钮展开 `mockProposalItems` 列表，带 confidence 与 excerpt

- [ ] **Step 6: 收件箱** — 表格展示 batch；checkbox 勾选；「应用选中」按钮 `alert('原型：已应用')`

- [ ] **Step 7: 分享页 + 预览页** — 模板下拉（weekly_digest / meeting_summary / task_list）；「预览」→ `/share/preview?template=...`；「复制」调用 clipboard；「模拟发飞书」toast

- [ ] **Step 8: 设置页** — 表单项占位：OpenAI Key、Obsidian 路径、飞书 Webhook（均无持久化）

- [ ] **Step 9: 手动验证**

```bash
npm run dev
# 浏览器打开 http://localhost:3000 ，逐一点击侧栏所有链接
```

Expected: 所有页面可访问、无 404、原型横幅可见

- [ ] **Step 10: Commit**

```bash
git add src/lib/mock-data.ts src/components src/app
git commit -m "feat(prototype): add clickable UI mock with fake data"
```

**Task P 完成标准:** 你可在一轮浏览中走完：仪表盘 → 看板 → 会议上传/抽取 UI → 收件箱 → 分享预览 → 设置。

---

# 阶段 0：项目脚手架

### Task 0: 初始化 Next.js 与工具链

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `vitest.config.ts`, `.env.example`, `.gitignore`

- [ ] **Step 1: 创建 Next.js 应用**

```bash
cd /Users/hansen/workspace/MyProject
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
```

Expected: 项目可 `npm run dev`

- [ ] **Step 2: 安装核心依赖**

```bash
npm install drizzle-orm better-sqlite3 zod ai @ai-sdk/openai pdf-parse chokidar gray-matter uuid
npm install -D drizzle-kit @types/better-sqlite3 vitest @vitejs/plugin-react @testing-library/react happy-dom
npx shadcn@latest init -y -d
```

- [ ] **Step 3: 配置 Vitest**

Create `vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
```

Add to `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 4: 配置 `.env.example`**

```env
DATABASE_URL=file:./data/pm.db
OPENAI_API_KEY=
LLM_BASE_URL=
STORAGE_PATH=./storage
OBSIDIAN_VAULT_PATH=
FEISHU_WEBHOOK_URL=
SETTINGS_ENCRYPTION_KEY=change-me-32-chars-minimum!!
```

- [ ] **Step 5: 更新 `.gitignore`**

```
data/
storage/
.env
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with core dependencies"
```

---

# 阶段 M1：核心项目管理 + AI 提案流（3–4 周）

### Task 1: 数据库 Schema

**Files:**
- Create: `src/lib/db/schema.ts`, `drizzle.config.ts`, `src/lib/db/index.ts`, `src/lib/db/migrate.ts`

- [ ] **Step 1: 编写 schema**

Create `src/lib/db/schema.ts`:

```typescript
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const workspaces = sqliteTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("active"),
  obsidianFolder: text("obsidian_folder"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const goals = sqliteTable("goals", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  successCriteria: text("success_criteria"),
  status: text("status").notNull().default("active"),
});

export const milestones = sqliteTable("milestones", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  dueDate: text("due_date"),
  status: text("status").notNull().default("open"),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  parentId: text("parent_id"),
  blockedById: text("blocked_by_id"),
  milestoneId: text("milestone_id"),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("backlog"),
  priority: text("priority").notNull().default("normal"),
  assignee: text("assignee"),
  dueDate: text("due_date"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const aiProposals = sqliteTable("ai_proposals", {
  id: text("id").primaryKey(),
  batchId: text("batch_id").notNull(),
  projectId: text("project_id").notNull(),
  meetingId: text("meeting_id"),
  itemsJson: text("items_json").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  appliedAt: integer("applied_at", { mode: "timestamp" }),
});

export const activityLogs = sqliteTable("activity_logs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  action: text("action").notNull(),
  payloadJson: text("payload_json"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  valueEncrypted: text("value_encrypted").notNull(),
});
```

- [ ] **Step 2: Drizzle 配置与连接**

`drizzle.config.ts`:

```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: { url: process.env.DATABASE_URL ?? "file:./data/pm.db" },
});
```

`src/lib/db/index.ts`:

```typescript
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import fs from "fs";
import path from "path";

const dbPath = process.env.DATABASE_URL?.replace("file:", "") ?? "./data/pm.db";
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const sqlite = new Database(dbPath);
export const db = drizzle(sqlite, { schema });
```

- [ ] **Step 3: 生成并执行迁移**

```bash
npx drizzle-kit generate
npx drizzle-kit migrate
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/db drizzle.config.ts drizzle/
git commit -m "feat: add Drizzle schema for core entities"
```

---

### Task 2: TaskService（TDD）

**Files:**
- Create: `src/lib/domain/task-service.ts`, `src/lib/utils/id.ts`, `tests/domain/task-service.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/domain/task-service.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/lib/db/schema";
import { TaskService } from "@/lib/domain/task-service";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

describe("TaskService", () => {
  let service: TaskService;

  beforeEach(() => {
    const sqlite = new Database(":memory:");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });
    service = new TaskService(db);
  });

  it("creates task with default backlog status", async () => {
    const task = await service.create({
      projectId: "proj-1",
      title: "实现看板 API",
    });
    expect(task.title).toBe("实现看板 API");
    expect(task.status).toBe("backlog");
  });

  it("updates status for kanban drag", async () => {
    const task = await service.create({ projectId: "proj-1", title: "T1" });
    const updated = await service.updateStatus(task.id, "in_progress");
    expect(updated.status).toBe("in_progress");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test -- tests/domain/task-service.test.ts
```

Expected: FAIL — `TaskService` not found

- [ ] **Step 3: 实现 TaskService**

`src/lib/utils/id.ts`:

```typescript
import { randomUUID } from "crypto";
export const newId = () => randomUUID();
```

`src/lib/domain/task-service.ts`:

```typescript
import { eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "@/lib/db/schema";
import { newId } from "@/lib/utils/id";

type DB = BetterSQLite3Database<typeof schema>;

export class TaskService {
  constructor(private db: DB) {}

  async create(input: {
    projectId: string;
    title: string;
    description?: string;
    priority?: string;
    assignee?: string;
    dueDate?: string;
    parentId?: string;
    milestoneId?: string;
  }) {
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.tasks).values({
      id,
      projectId: input.projectId,
      title: input.title,
      description: input.description ?? null,
      priority: input.priority ?? "normal",
      assignee: input.assignee ?? null,
      dueDate: input.dueDate ?? null,
      parentId: input.parentId ?? null,
      milestoneId: input.milestoneId ?? null,
      status: "backlog",
      sortOrder: 0,
      createdAt: now,
    });
    const [row] = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id));
    return row;
  }

  async updateStatus(id: string, status: string) {
    await this.db
      .update(schema.tasks)
      .set({ status })
      .where(eq(schema.tasks.id, id));
    const [row] = await this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id));
    return row;
  }

  async listByProject(projectId: string) {
    return this.db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.projectId, projectId));
  }
}
```

- [ ] **Step 4: 运行测试通过**

```bash
npm test -- tests/domain/task-service.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/task-service.ts src/lib/utils/id.ts tests/domain/task-service.test.ts
git commit -m "feat: add TaskService with create and status update"
```

---

### Task 3: ProjectService + 种子 Workspace

**Files:**
- Create: `src/lib/domain/project-service.ts`, `src/lib/db/seed.ts`

- [ ] **Step 1: 实现 ProjectService**

`src/lib/domain/project-service.ts` — 方法：`create`, `list`, `getById`, `update`（含 `obsidianFolder`）

- [ ] **Step 2: seed 默认 workspace**

`src/lib/db/seed.ts` — 若 `workspaces` 为空则插入 `default` workspace

- [ ] **Step 3: API `GET/POST /api/projects`**

`src/app/api/projects/route.ts` — 调用 ProjectService

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: add ProjectService and projects API"
```

---

### Task 4: 看板 UI + 拖拽

**Files:**
- Create: `src/components/kanban-board.tsx`, `src/app/projects/[id]/board/page.tsx`
- Modify: `src/app/api/tasks/route.ts`（PATCH status）

- [ ] **Step 1: 安装 dnd-kit**

```bash
npm install @dnd-kit/core @dnd-kit/sortable
```

- [ ] **Step 2: KanbanBoard 组件**

四列：`backlog | todo | in_progress | done`，拖拽结束调用 `PATCH /api/tasks?id=` body `{ status }`

- [ ] **Step 3: 项目看板页**

`src/app/projects/[id]/board/page.tsx` — 加载任务并渲染 KanbanBoard

- [ ] **Step 4: 手动验证**

```bash
npm run dev
```

访问 `/projects/{id}/board`，拖拽任务，刷新后状态保持。

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add kanban board with drag-and-drop"
```

---

### Task 5: 目标与里程碑

**Files:**
- Create: `src/lib/domain/goal-service.ts`, `src/lib/domain/milestone-service.ts`
- Create: `src/app/projects/[id]/goals/page.tsx`
- Create: `src/app/api/goals/route.ts`, `src/app/api/milestones/route.ts`

- [ ] **Step 1: GoalService / MilestoneService CRUD**

- [ ] **Step 2: 目标页 UI** — 列表目标、关联里程碑、完成度展示（任务数 rollup 可简化为里程碑 status）

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: add goals and milestones"
```

---

### Task 6: AI Proposal Schema + ProposalService

**Files:**
- Create: `src/lib/ai/schemas/proposal-items.ts`, `src/lib/domain/proposal-service.ts`, `tests/domain/proposal-service.test.ts`

- [ ] **Step 1: Zod Schema**

`src/lib/ai/schemas/proposal-items.ts`:

```typescript
import { z } from "zod";

export const proposalItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("new_task"),
    confidence: z.number().min(0).max(1),
    draft: z.object({
      title: z.string(),
      description: z.string().optional(),
      assignee: z.string().optional(),
      dueDate: z.string().optional(),
      priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    }),
  }),
  z.object({
    type: z.literal("knowledge"),
    confidence: z.number(),
    title: z.string(),
    content: z.string(),
    tags: z.array(z.string()).default([]),
  }),
  // goal_adjustment, milestone, update_task, decision, risk, follow_up — 同设计规格 §3.4.2
]);

export const proposalBatchSchema = z.object({
  items: z.array(proposalItemSchema),
});
```

- [ ] **Step 2: ProposalService 测试 + 实现**

方法：`createBatch`, `listPending`, `applyItems(batchId, itemIndexes[])`

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: add proposal schemas and ProposalService"
```

---

### Task 7: apply-proposal 写库逻辑

**Files:**
- Create: `src/lib/domain/apply-proposal.ts`, `tests/domain/apply-proposal.test.ts`

- [ ] **Step 1: 失败测试 — apply new_task**

```typescript
it("applies new_task item and logs activity", async () => {
  const batch = await proposalService.createBatch({
    projectId: "p1",
    items: [{ type: "new_task", confidence: 1, draft: { title: "跟进合同", priority: "high" } }],
  });
  await applyProposal(db, batch.id, [0]);
  const tasks = await taskService.listByProject("p1");
  expect(tasks.some((t) => t.title === "跟进合同")).toBe(true);
});
```

- [ ] **Step 2: 实现 `applyProposal`**

按 `type` 分派到 TaskService / GoalService / KnowledgeService；写 `activityLogs`；更新 proposal `status`

- [ ] **Step 3: 测试通过 + Commit**

```bash
git commit -m "feat: apply AI proposal items to domain entities"
```

---

### Task 8: AI 对话与提案生成（不自动写库）

**Files:**
- Create: `src/lib/ai/context-builder.ts`, `src/lib/ai/orchestrator.ts`, `src/app/api/ai/chat/route.ts`

- [ ] **Step 1: context-builder**

输入 `projectId`，输出 JSON 快照：项目名、目标列表、最近 20 条任务、待处理提案数

- [ ] **Step 2: orchestrator.chat**

使用 `streamText`；若检测到用户意图为「创建任务」等变更，返回 `proposalBatch` 字段（结构化 JSON），由前端展示「提交为提案」

- [ ] **Step 3: API route** — `POST { projectId, messages }`

- [ ] **Step 4: 项目页侧边 AI 面板组件**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add AI chat with proposal generation"
```

---

### Task 9: 全局提案收件箱 + 仪表盘

**Files:**
- Create: `src/app/inbox/page.tsx`, `src/components/proposal-inbox.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: `/inbox`** — 列出 `status=pending|partial` 的 batches，勾选条目调用 `POST /api/proposals/apply`

- [ ] **Step 2: 仪表盘三栏**

今日任务（`dueDate` 今日或逾期）、目标概览、待审核提案数

- [ ] **Step 3: Commit**

```bash
git commit -m "feat: add dashboard and global proposal inbox"
```

---

**M1 完成标准:** 可创建项目/任务/目标；看板拖拽；AI 对话生成提案；收件箱审核落库；仪表盘可见。

---

# 阶段 M2：会议 + PDF 拆解（约 3 周）

### Task 10: 扩展 Schema（Meeting、DocumentAsset、Knowledge）

**Files:**
- Modify: `src/lib/db/schema.ts` — 新增 `meetings`, `documentAssets`, `knowledgeEntries`, `notes`

```typescript
export const meetings = sqliteTable("meetings", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  title: text("title").notNull(),
  heldAt: text("held_at"),
  rawNotesMarkdown: text("raw_notes_markdown"),
  pdfAssetId: text("pdf_asset_id"),
  extractionStatus: text("extraction_status").default("none"),
  linkedProposalBatchId: text("linked_proposal_batch_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const documentAssets = sqliteTable("document_assets", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  storagePath: text("storage_path").notNull(),
  parseStatus: text("parse_status").notNull().default("pending"),
  extractedTextPath: text("extracted_text_path"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const knowledgeEntries = sqliteTable("knowledge_entries", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull(),
  meetingId: text("meeting_id"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  entryType: text("entry_type").notNull().default("general"),
  tagsJson: text("tags_json"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});
```

- [ ] 运行 `drizzle-kit generate && drizzle-kit migrate`
- [ ] Commit: `feat: add meeting and knowledge schema`

---

### Task 11: PdfExtractor（TDD）

**Files:**
- Create: `src/lib/adapters/pdf-extractor.ts`, `tests/adapters/pdf-extractor.test.ts`
- Create: `tests/fixtures/sample-meeting.pdf`（提交一个 1 页含文本的测试 PDF）

- [ ] **Step 1: 失败测试**

```typescript
it("extracts text from PDF buffer", async () => {
  const buf = fs.readFileSync("tests/fixtures/sample-meeting.pdf");
  const text = await extractPdfText(buf);
  expect(text).toContain("会议纪要");
});
```

- [ ] **Step 2: 实现**

```typescript
import pdf from "pdf-parse";

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const data = await pdf(buffer);
  return data.text.trim();
}
```

- [ ] **Step 3: 测试通过 + Commit**

---

### Task 12: MeetingService + 上传 API

**Files:**
- Create: `src/lib/domain/meeting-service.ts`
- Create: `src/app/api/meetings/route.ts`
- Create: `src/app/api/meetings/[id]/upload/route.ts`

- [ ] **Step 1:** `uploadPdf` — 存 `storage/{projectId}/{uuid}.pdf`，写 `documentAssets`，更新 `meetings.pdfAssetId`

- [ ] **Step 2:** `parsePdf` — 调 PdfExtractor，缓存文本到 `storage/.../extracted.txt`

- [ ] **Step 3: Commit**

---

### Task 13: 会议 AI 抽取

**Files:**
- Create: `src/lib/ai/schemas/meeting-extraction.ts`
- Modify: `src/lib/ai/orchestrator.ts` — `extractMeeting(projectId, meetingId, text)`
- Create: `src/app/api/meetings/[id]/extract/route.ts`

- [ ] **Step 1:** Zod schema 对齐设计规格附录（含 `sourceSpans`）

- [ ] **Step 2:** Prompt — 要求仅基于原文抽取；无依据则不产出条目

- [ ] **Step 3:** 抽取结果 → `ProposalService.createBatch` + 关联 `meeting.linkedProposalBatchId`

- [ ] **Step 4: 会议详情页 UI** — 上传 PDF、触发抽取、跳转收件箱审核（展示 `sourceSpans` excerpt）

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: meeting PDF upload and AI extraction to proposals"
```

---

### Task 14: ActivityLog + 项目时间线

**Files:**
- Create: `src/lib/domain/activity-log-service.ts`
- Create: `src/components/project-timeline.tsx`

- [ ] 所有 `applyProposal` 与手动 CRUD 写 log
- [ ] 项目概览页展示时间线
- [ ] Commit: `feat: add activity timeline`

---

**M2 完成标准:** 上传 PDF → 抽取 → 收件箱审核 → 任务/知识库更新；时间线可见。

---

# 阶段 M3：Obsidian Bridge（约 2–3 周）

### Task 15: ObsidianBridge（TDD）

**Files:**
- Create: `src/lib/adapters/obsidian-bridge.ts`, `tests/adapters/obsidian-bridge.test.ts`

- [ ] **Step 1: 测试用临时目录作 vault**

```typescript
it("writes note with frontmatter", async () => {
  const bridge = new ObsidianBridge(tmpVault);
  await bridge.writeNote({
    folder: "Projects/Demo",
    noteId: "note-1",
    projectId: "p1",
    pmType: "meeting_notes",
    body: "## 讨论\n内容",
  });
  const raw = fs.readFileSync(path.join(tmpVault, "Projects/Demo/note-1.md"), "utf8");
  expect(raw).toContain("pm_id: p1");
});
```

- [ ] **Step 2: 实现 readNote / writeNote / listFolder**（gray-matter 解析 frontmatter）

- [ ] **Step 3: chokidar 监听** — `src/lib/adapters/obsidian-watcher.ts`，debounce 3s 回调刷新

- [ ] **Step 4: Commit**

---

### Task 16: Note 实体与同步 UI

**Files:**
- Modify: `src/lib/db/schema.ts` — `notes` 表（`syncMode`, `obsidianPath`, `authority`）
- Create: `src/app/projects/[id]/notes/page.tsx`
- Modify: `src/app/settings/page.tsx` — vault 路径校验

- [ ] linked 笔记列表；打开 Obsidian 路径提示；冲突 diff 模态（比较 `mtime` vs `pm_updated`）

- [ ] Commit: `feat: Obsidian note sync with conflict UI`

---

**M3 完成标准:** 配置 vault 后，项目笔记可读写 `.md`；冲突可人工解决。

---

# 阶段 M4：分享与飞书 + 微信 W2（约 2 周）

### Task 17: Share 模板与服务

**Files:**
- Create: `src/lib/share/templates.ts`, `src/lib/share/share-service.ts`
- Create: `src/lib/db/schema.ts` — `shareLogs` 表

- [ ] **Step 1: templates** — `weekly_digest`, `meeting_summary`, `task_list`, `changes_applied` 生成 `SharePayload`

- [ ] **Step 2: ShareService.build(templateId, context)` 

- [ ] **Step 3: Commit**

---

### Task 18: FeishuAdapter

**Files:**
- Create: `src/lib/adapters/feishu-adapter.ts`, `tests/adapters/feishu-adapter.test.ts`

- [ ] **Step 1: 单元测试 mock fetch**

```typescript
it("posts text payload to webhook", async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true });
  await sendFeishuMessage("https://hook.test", { title: "周报", summary: "..." }, fetchMock);
  expect(fetchMock).toHaveBeenCalledOnce();
});
```

- [ ] **Step 2: 实现** — 飞书 text / post 格式；超 4KB 分片

- [ ] **Step 3: API `POST /api/share`** — body `{ templateId, projectId, channel: "feishu" | "wechat_manual", ... }`

- [ ] **Step 4: Commit**

---

### Task 19: 分享中心 + 微信 W2 预览页

**Files:**
- Create: `src/app/projects/[id]/share/page.tsx`
- Create: `src/app/share/preview/page.tsx`
- Create: `src/components/share-preview.tsx`

- [ ] 项目分享页：选模板 → 预览 →「发送到飞书」/「复制到微信」

- [ ] `share-preview` — 移动端友好；`navigator.clipboard.writeText`

- [ ] `ShareLog.channel = wechat_manual` 仅记录生成，不表示已发送

- [ ] Commit: `feat: share center with Feishu push and WeChat copy flow`

---

### Task 20: Settings 集成页

**Files:**
- Modify: `src/app/settings/page.tsx`, `src/lib/utils/crypto-settings.ts`

- [ ] LLM API Key、飞书 Webhook、Obsidian 路径 — 加密存入 `app_settings`

- [ ] 启动时校验 `OBSIDIAN_VAULT_PATH` 是否存在（警告横幅）

- [ ] Commit: `feat: settings page for integrations`

---

**M4 / MVP 闭环完成标准:** 设计规格 §1.4 五项全部可演示。

---

# 阶段 M5（按需）

| 条目 | 任务要点 |
|------|----------|
| OCR | `pdf-extractor` 检测无文本 → Tesseract |
| RAG | 本地 embedding + sqlite-vec 索引 linked 笔记 |
| 定时 digest | `node-cron` 每周一调 ShareService + Feishu |
| 分享短图 | html-to-image 生成 PNG |

---

# Docker 本机部署

### Task 21: docker-compose

**Files:**
- Create: `docker-compose.yml`, `Dockerfile`

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
      - ./storage:/app/storage
      - ${OBSIDIAN_VAULT_PATH}:/vault:rw
    environment:
      DATABASE_URL: file:/app/data/pm.db
      STORAGE_PATH: /app/storage
      OBSIDIAN_VAULT_PATH: /vault
```

- [ ] `docker compose up` 可访问应用
- [ ] Commit: `chore: add Docker Compose for local deploy`

---

## 规格覆盖自检

| 规格章节 | 对应 Task |
|----------|-----------|
| §3.1 执行中心 | Task 2, 4, 9 |
| §3.2 规划中心 | Task 5 |
| §3.3 复盘/知识 | Task 10, 14, 16 |
| §3.4 会议 PDF | Task 10–13 |
| §3.5 Obsidian | Task 15–16 |
| §3.6 转发 W2/飞书 | Task 17–19 |
| §4.5 AI 编排 | Task 6–8, 13 |
| §6 界面 IA | **Task P**, Task 4, 5, 9, 13, 16, 19 |
| §7 非功能 | Task 0 env, 20 crypto, 21 docker |

---

## 建议执行顺序（Subagent-Driven v1.1）

1. **Task 0** Step 1–2 — Next.js + shadcn  
2. **Task P** — 可交互原型（给你先看 UI）  
3. **Task 0** Step 3–6 — Vitest、Drizzle、env  
4. **M1** Task 1–9 — 后端与真实数据替换 mock  
5. **M2** → **M4** / **M3** → **M5**  

> 实现 M1 时：用真实 API **替换** mock-data 引用，保留 `prototype-banner` 直至全站功能对齐后删除。

---

*计划版本 1.1 — 2026-05-24（新增 Task P 原型阶段）*
