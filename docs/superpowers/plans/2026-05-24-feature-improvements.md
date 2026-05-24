# Feature Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现项目归档/恢复、提案忽略、目标 CRUD 管理、全页面移动端响应式适配。

**Architecture:** Track A 完成数据层和 API 路由（可独立执行）；Track B 完成移动端响应式（可独立执行）；Track C 完成前端功能 UI（依赖 Track A 完成）。

**Tech Stack:** Next.js 16 App Router, Drizzle ORM + better-sqlite3, Tailwind CSS, shadcn/ui, Vitest

---

## 文件结构

**新增：**
```
src/app/projects/archived/page.tsx           归档项目页
src/app/api/projects/[id]/route.ts           PATCH archive/restore
src/app/api/proposals/[id]/ignore/route.ts   POST ignore
src/app/api/projects/[id]/goals/route.ts     POST create goal
src/app/api/goals/[id]/route.ts              PATCH update / DELETE delete goal
src/components/ui/sheet.tsx                  shadcn Sheet 组件（移动端抽屉）
src/components/ui/dropdown-menu.tsx          shadcn DropdownMenu 组件
tests/domain/project-service.test.ts         ProjectService 单测
tests/domain/goal-proposal-service.test.ts   GoalService + ProposalService 单测
```

**修改：**
```
src/lib/domain/project-service.ts            list() 过滤 active；archive/restore/listArchived
src/lib/domain/goal-service.ts               新增 delete(id)
src/lib/domain/proposal-service.ts           新增 ignore(id)
src/components/layout/app-shell.tsx          移动端 Header + Sheet 导航；归档菜单项
src/components/kanban-board.tsx              移动端横向滚动
src/app/projects/page.tsx                    ProjectCard 归档菜单
src/app/projects/[id]/goals/page.tsx         改客户端组件，完整 CRUD
src/app/inbox/inbox-client.tsx               忽略按钮
src/app/projects/[id]/meetings/page.tsx      移动端卡片列表
```

---

## Track A: 数据层 + API 路由

---

### Task 1 [Track A]: ProjectService — 归档相关方法 + 测试

**Files:**
- Modify: `src/lib/domain/project-service.ts`
- Create: `tests/domain/project-service.test.ts`

- [ ] **Step 1: 写失败测试**

```typescript
// tests/domain/project-service.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { ProjectService } from "@/lib/domain/project-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/project-svc-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({
    id: "ws-1",
    name: "WS",
    createdAt: new Date(),
  });
  return new ProjectService(db);
}

describe("ProjectService", () => {
  let svc: ProjectService;
  beforeEach(async () => { svc = await setup(); });

  it("list() excludes archived projects", async () => {
    await svc.create({ name: "Active" });
    const p = await svc.create({ name: "ToArchive" });
    await svc.archive(p!.id);
    const list = await svc.list();
    expect(list.map((x) => x.name)).toContain("Active");
    expect(list.map((x) => x.name)).not.toContain("ToArchive");
  });

  it("listArchived() returns only archived projects", async () => {
    await svc.create({ name: "Active" });
    const p = await svc.create({ name: "Archived" });
    await svc.archive(p!.id);
    const archived = await svc.listArchived();
    expect(archived).toHaveLength(1);
    expect(archived[0].name).toBe("Archived");
  });

  it("restore() moves archived project back to active", async () => {
    const p = await svc.create({ name: "Project" });
    await svc.archive(p!.id);
    await svc.restore(p!.id);
    const list = await svc.list();
    expect(list.map((x) => x.name)).toContain("Project");
    const archived = await svc.listArchived();
    expect(archived).toHaveLength(0);
  });
});
```

- [ ] **Step 2: 运行确认失败**

```bash
npx vitest run tests/domain/project-service.test.ts
```
Expected: FAIL — `svc.archive is not a function`

- [ ] **Step 3: 实现方法**

完整替换 `src/lib/domain/project-service.ts`：

```typescript
import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { DEFAULT_WORKSPACE_ID } from "@/lib/constants/workspace";
import { newId } from "@/lib/utils/id";

export class ProjectService {
  constructor(private db: AppDatabase) {}

  async resolveWorkspaceId(): Promise<string> {
    const [existing] = await this.db
      .select()
      .from(schema.workspaces)
      .limit(1);
    if (existing) return existing.id;
    const now = new Date();
    await this.db.insert(schema.workspaces).values({
      id: DEFAULT_WORKSPACE_ID,
      name: "默认工作区",
      createdAt: now,
    });
    return DEFAULT_WORKSPACE_ID;
  }

  async list() {
    return this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.status, "active"));
  }

  async listArchived() {
    return this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.status, "archived"));
  }

  async getById(id: string) {
    const [row] = await this.db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, id));
    return row;
  }

  async archive(id: string) {
    await this.db
      .update(schema.projects)
      .set({ status: "archived" })
      .where(eq(schema.projects.id, id));
  }

  async restore(id: string) {
    await this.db
      .update(schema.projects)
      .set({ status: "active" })
      .where(eq(schema.projects.id, id));
  }

  async create(input: {
    workspaceId?: string;
    name: string;
    description?: string;
    groupLabel?: string;
    color?: string;
    obsidianFolder?: string;
  }) {
    const workspaceId =
      input.workspaceId ?? (await this.resolveWorkspaceId());
    const id = newId();
    const now = new Date();
    await this.db.insert(schema.projects).values({
      id,
      workspaceId,
      name: input.name,
      description: input.description ?? null,
      groupLabel: input.groupLabel ?? "工作",
      color: input.color ?? "bg-blue-500",
      obsidianFolder: input.obsidianFolder ?? null,
      status: "active",
      createdAt: now,
    });
    return this.getById(id);
  }
}
```

- [ ] **Step 4: 运行确认通过**

```bash
npx vitest run tests/domain/project-service.test.ts
```
Expected: 3 passed

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/project-service.ts tests/domain/project-service.test.ts
git commit -m "feat: ProjectService archive/restore/listArchived + filter active in list()"
```

---

### Task 2 [Track A]: GoalService.delete + ProposalService.ignore + 测试

**Files:**
- Modify: `src/lib/domain/goal-service.ts`
- Modify: `src/lib/domain/proposal-service.ts`
- Create: `tests/domain/goal-proposal-service.test.ts`

- [ ] **Step 1: 写失败测试**

```typescript
// tests/domain/goal-proposal-service.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "path";
import { createDbConnection } from "@/lib/db/connection";
import { GoalService } from "@/lib/domain/goal-service";
import { ProposalService } from "@/lib/domain/proposal-service";
import * as schema from "@/lib/db/schema";

async function setup() {
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const db = createDbConnection(`/tmp/goal-proposal-test-${uid}.db`);
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  await db.insert(schema.workspaces).values({ id: "ws-1", name: "WS", createdAt: new Date() });
  await db.insert(schema.projects).values({
    id: "proj-1", workspaceId: "ws-1", name: "P", groupLabel: "工作",
    color: "bg-blue-500", status: "active", createdAt: new Date(),
  });
  return { db, goalSvc: new GoalService(db), proposalSvc: new ProposalService(db) };
}

describe("GoalService.delete", () => {
  it("removes the goal", async () => {
    const { goalSvc } = await setup();
    const goal = await goalSvc.create({ projectId: "proj-1", title: "G1" });
    await goalSvc.delete(goal.id);
    const list = await goalSvc.listByProject("proj-1");
    expect(list).toHaveLength(0);
  });
});

describe("ProposalService.ignore", () => {
  it("sets status to ignored and removes from listPending", async () => {
    const { proposalSvc } = await setup();
    const batch = await proposalSvc.createBatch({
      projectId: "proj-1",
      items: [{ type: "new_task", confidence: 0.8, draft: { title: "T", priority: "normal" } }],
    });
    await proposalSvc.ignore(batch.id);
    const pending = await proposalSvc.listPending();
    expect(pending.find((p) => p.id === batch.id)).toBeUndefined();
  });
});
```

- [ ] **Step 2: 运行确认失败**

```bash
npx vitest run tests/domain/goal-proposal-service.test.ts
```
Expected: FAIL — `goalSvc.delete is not a function`

- [ ] **Step 3: 实现 GoalService.delete**

在 `src/lib/domain/goal-service.ts` 的 `findFirstByProject` 方法后追加：

```typescript
  async delete(id: string) {
    await this.db.delete(schema.goals).where(eq(schema.goals.id, id));
  }
```

需要在文件顶部确认已导入 `eq`（已有）。

- [ ] **Step 4: 实现 ProposalService.ignore**

在 `src/lib/domain/proposal-service.ts` 的 `updateAfterApply` 方法后追加：

```typescript
  async ignore(id: string) {
    await this.db
      .update(schema.aiProposals)
      .set({ status: "ignored" })
      .where(eq(schema.aiProposals.id, id));
  }
```

- [ ] **Step 5: 运行确认通过**

```bash
npx vitest run tests/domain/goal-proposal-service.test.ts
```
Expected: 2 passed

- [ ] **Step 6: Commit**

```bash
git add src/lib/domain/goal-service.ts src/lib/domain/proposal-service.ts tests/domain/goal-proposal-service.test.ts
git commit -m "feat: GoalService.delete + ProposalService.ignore"
```

---

### Task 3 [Track A]: API 路由 — 归档、忽略、目标 CRUD

**Files:**
- Create: `src/app/api/projects/[id]/route.ts`
- Create: `src/app/api/proposals/[id]/ignore/route.ts`
- Create: `src/app/api/projects/[id]/goals/route.ts`
- Create: `src/app/api/goals/[id]/route.ts`

- [ ] **Step 1: 创建 PATCH /api/projects/[id]（归档/恢复）**

```typescript
// src/app/api/projects/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as { action?: string };

  if (body.action !== "archive" && body.action !== "restore") {
    return NextResponse.json({ error: "action must be archive or restore" }, { status: 400 });
  }

  const svc = new ProjectService(getDb());
  const project = await svc.getById(id);
  if (!project) {
    return NextResponse.json({ error: "project not found" }, { status: 404 });
  }

  if (body.action === "archive") {
    await svc.archive(id);
  } else {
    await svc.restore(id);
  }

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: 创建 POST /api/proposals/[id]/ignore**

```typescript
// src/app/api/proposals/[id]/ignore/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProposalService } from "@/lib/domain/proposal-service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const svc = new ProposalService(getDb());
  const row = await svc.getById(id);
  if (!row) {
    return NextResponse.json({ error: "proposal not found" }, { status: 404 });
  }
  await svc.ignore(id);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: 创建 POST /api/projects/[id]/goals（创建目标）**

```typescript
// src/app/api/projects/[id]/goals/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { GoalService } from "@/lib/domain/goal-service";
import { requireProject } from "@/lib/data/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;
  await requireProject(projectId);

  const body = (await request.json()) as { title?: string; successCriteria?: string };
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  const goal = await new GoalService(getDb()).create({
    projectId,
    title: body.title.trim(),
    successCriteria: body.successCriteria?.trim() || undefined,
  });
  return NextResponse.json(goal, { status: 201 });
}
```

- [ ] **Step 4: 创建 PATCH+DELETE /api/goals/[id]**

```typescript
// src/app/api/goals/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { GoalService } from "@/lib/domain/goal-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  const body = (await request.json()) as {
    title?: string;
    successCriteria?: string;
    progress?: number;
  };

  const patch: { title?: string; successCriteria?: string; progress?: number } = {};
  if (body.title !== undefined) patch.title = body.title.trim();
  if (body.successCriteria !== undefined) patch.successCriteria = body.successCriteria.trim();
  if (body.progress !== undefined) {
    const p = Number(body.progress);
    if (isNaN(p) || p < 0 || p > 100) {
      return NextResponse.json({ error: "progress must be 0–100" }, { status: 400 });
    }
    patch.progress = p;
  }

  const updated = await new GoalService(getDb()).update(id, patch);
  if (!updated) {
    return NextResponse.json({ error: "goal not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id } = await context.params;
  await new GoalService(getDb()).delete(id);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 5: 运行全量测试确认无回归**

```bash
npm test
```
Expected: all tests pass

- [ ] **Step 6: Commit**

```bash
git add src/app/api/projects/\[id\]/route.ts \
        src/app/api/proposals/\[id\]/ignore/route.ts \
        src/app/api/projects/\[id\]/goals/route.ts \
        src/app/api/goals/\[id\]/route.ts
git commit -m "feat: API routes for project archive, proposal ignore, goal CRUD"
```

---

## Track B: 移动端响应式

---

### Task 4 [Track B]: AppShell 移动端 Header + 抽屉导航

**Files:**
- Modify: `src/components/layout/app-shell.tsx`
- Run: `npx shadcn@latest add sheet`

- [ ] **Step 1: 安装 Sheet 组件**

```bash
npx shadcn@latest add sheet
```
Expected: `src/components/ui/sheet.tsx` 创建成功

- [ ] **Step 2: 替换 app-shell.tsx**

完整替换 `src/components/layout/app-shell.tsx`：

```typescript
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PrototypeBanner } from "@/components/prototype-banner";
import { DEMO_PROJECT_ID } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type SidebarProject = {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  groupLabel: string;
  pendingProposals?: number;
};

const mainNav = (pendingCount: number) => [
  { href: "/", label: "总览仪表盘" },
  { href: "/projects", label: "全部项目" },
  { href: "/projects/archived", label: "归档项目" },
  {
    href: "/inbox",
    label: "提案收件箱",
    badge: pendingCount > 0 ? pendingCount : undefined,
  },
  { href: "/settings", label: "设置" },
];

function projectNav(projectId: string) {
  const base = `/projects/${projectId}`;
  return [
    { href: `${base}/board`, label: "看板" },
    { href: `${base}/goals`, label: "目标" },
    { href: `${base}/meetings`, label: "会议" },
    { href: `${base}/knowledge`, label: "知识库" },
    { href: `${base}/notes`, label: "笔记" },
    { href: `${base}/share`, label: "转发" },
  ];
}

function SidebarContent({
  pathname,
  projects,
  pendingProposalCount,
  projectId,
  currentProject,
  inProject,
  onNav,
}: {
  pathname: string;
  projects: SidebarProject[];
  pendingProposalCount: number;
  projectId: string;
  currentProject: SidebarProject | undefined;
  inProject: boolean;
  onNav?: () => void;
}) {
  return (
    <div className="flex flex-col h-full p-4">
      <div className="mb-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          AI 项目管理
        </p>
        <p className="mt-1 text-sm font-semibold">个人工作台</p>
      </div>

      <nav className="space-y-1">
        {mainNav(pendingProposalCount).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNav}
            className={cn(
              "flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted min-h-[44px]",
              pathname === item.href && "bg-muted font-medium",
            )}
          >
            {item.label}
            {item.badge != null && (
              <Badge variant="secondary">{item.badge}</Badge>
            )}
          </Link>
        ))}
      </nav>

      <p className="mb-2 mt-6 text-xs font-medium uppercase text-muted-foreground">
        我的项目 ({projects.length})
      </p>
      <nav className="max-h-48 space-y-0.5 overflow-y-auto">
        {projects.map((p) => {
          const active = p.id === projectId && inProject;
          return (
            <Link
              key={p.id}
              href={`/projects/${p.id}/board`}
              onClick={onNav}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted min-h-[44px]",
                active && "bg-muted font-medium",
              )}
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", p.color)} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              {(p.pendingProposals ?? 0) > 0 && (
                <Badge variant="outline" className="shrink-0 text-xs">
                  {p.pendingProposals}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>

      {inProject && currentProject && (
        <>
          <p className="mb-2 mt-4 text-xs font-medium uppercase text-muted-foreground">
            当前项目菜单
          </p>
          <nav className="space-y-1">
            {projectNav(projectId).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNav}
                className={cn(
                  "block rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-muted min-h-[44px] flex items-center",
                  pathname === item.href && "bg-muted font-medium",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

export function AppShell({
  children,
  projects,
  pendingProposalCount,
}: {
  children: React.ReactNode;
  projects: SidebarProject[];
  pendingProposalCount: number;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const projectId =
    pathname.match(/\/projects\/([^/]+)/)?.[1] ??
    projects[0]?.id ??
    DEMO_PROJECT_ID;
  const currentProject = projects.find((p) => p.id === projectId) ?? projects[0];
  const inProject =
    pathname.startsWith("/projects/") &&
    pathname !== "/projects" &&
    pathname !== "/projects/archived";

  const sidebarProps = {
    pathname,
    projects,
    pendingProposalCount,
    projectId,
    currentProject,
    inProject,
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PrototypeBanner mode="database" />

      {/* 移动端顶部 Header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b bg-background px-4 py-3 sm:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-muted"
              aria-label="打开导航"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                <rect y="3" width="20" height="2" rx="1" />
                <rect y="9" width="20" height="2" rx="1" />
                <rect y="15" width="20" height="2" rx="1" />
              </svg>
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <SidebarContent {...sidebarProps} onNav={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold">AI 项目管理</span>
        {pendingProposalCount > 0 && (
          <Badge variant="secondary">{pendingProposalCount}</Badge>
        )}
      </header>

      <div className="flex flex-1">
        {/* 桌面侧边栏 */}
        <aside className="hidden sm:flex w-60 shrink-0 flex-col border-r bg-muted/30">
          <SidebarContent {...sidebarProps} />
        </aside>

        <div className="flex flex-1 flex-col min-w-0">
          {inProject && currentProject && (
            <header className="flex items-center justify-between border-b px-4 sm:px-6 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className={cn("h-3 w-3 shrink-0 rounded-full", currentProject.color)} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-base sm:text-lg font-semibold truncate">
                      {currentProject.name}
                    </h1>
                    <Badge variant="outline" className="shrink-0">{currentProject.groupLabel}</Badge>
                  </div>
                  {currentProject.description && (
                    <p className="text-sm text-muted-foreground truncate hidden sm:block">
                      {currentProject.description}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/projects"
                className="text-sm text-muted-foreground hover:text-foreground shrink-0 ml-2"
              >
                切换 →
              </Link>
            </header>
          )}
          <main className="flex-1 overflow-auto p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 验证 TypeScript 编译**

```bash
npx tsc --noEmit
```
Expected: 0 errors

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/app-shell.tsx src/components/ui/sheet.tsx
git commit -m "feat: AppShell mobile header + Sheet drawer nav, add archived menu item"
```

---

### Task 5 [Track B]: 各页面移动端适配

**Files:**
- Modify: `src/components/kanban-board.tsx`
- Modify: `src/app/projects/page.tsx`
- Modify: `src/app/inbox/inbox-client.tsx`（仅布局，忽略按钮在 Task 7 添加）
- Modify: `src/app/projects/[id]/meetings/page.tsx`

- [ ] **Step 1: 看板横向滚动**

替换 `src/components/kanban-board.tsx` 中的外层 div：

旧代码（第 33 行附近）：
```tsx
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
```

新代码：
```tsx
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 md:grid md:grid-cols-4">
```

同时给每列 div 加最小宽度，将：
```tsx
        <div key={status} className="flex flex-col gap-2">
```
改为：
```tsx
        <div key={status} className="flex flex-col gap-2 min-w-[280px] md:min-w-0">
```

- [ ] **Step 2: 项目列表页 — 移动端单列**

`src/app/projects/page.tsx` 中：
```tsx
// 旧
<div className="grid gap-4 lg:grid-cols-2">
// 新（已经是单列，lg 才双列，无需改动）
```
已正确，跳过。

检查 `ProjectCard` 内部按钮高度，将「进入看板」按钮的 `buttonVariants({ size: "sm" })` 无需修改，shadcn 按钮默认满足 44px。

- [ ] **Step 3: 收件箱 Table → 移动端卡片化**

在 `src/app/inbox/inbox-client.tsx` 中，将 Table 部分改为在移动端显示卡片、桌面端显示 Table。在 `<Table>` 上方加：

找到：
```tsx
              <Table>
                <TableHeader>
```

在其前面插入移动端卡片（`sm:hidden`），在 `</Table>` 后加 `</div>` 闭合：

```tsx
              {/* 移动端卡片 */}
              <div className="space-y-2 sm:hidden">
                {batch.items.map((item) => (
                  <div
                    key={`mob-${batch.id}-${item.index}`}
                    className={cn(
                      "flex items-start gap-3 rounded-md border p-3",
                      item.applied && "opacity-50",
                    )}
                  >
                    <Checkbox
                      disabled={item.applied}
                      checked={
                        item.applied ||
                        (selected[batch.id]?.includes(item.index) ?? false)
                      }
                      onCheckedChange={() => toggle(batch.id, item.index)}
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-muted-foreground">{item.type}</span>
                        {item.applied && <Badge variant="secondary">已应用</Badge>}
                      </div>
                      <p className="font-medium text-sm mt-0.5">{item.title}</p>
                      {item.excerpt && (
                        <p className="text-xs text-muted-foreground mt-0.5">{item.excerpt}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        置信度 {(item.confidence * 100).toFixed(0)}%
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {/* 桌面端 Table */}
              <div className="hidden sm:block">
                <Table>
```

同时在文件顶部 import 处添加 `cn` 工具（如果还没有）：
```tsx
import { cn } from "@/lib/utils";
```

在原 `</Table>` 后加 `</div>`：
```tsx
                </Table>
              </div>
```

- [ ] **Step 4: 会议列表 — 移动端卡片**

在 `src/app/projects/[id]/meetings/page.tsx` 的 Table 前后，用同样的 `hidden sm:block` / `sm:hidden` 模式包裹：

找到：
```tsx
        <Table>
```
修改为：
```tsx
        <div className="hidden sm:block">
          <Table>
```

找到 `</Table>` 后的位置，改为：
```tsx
          </Table>
        </div>
        {/* 移动端卡片 */}
        <div className="space-y-3 sm:hidden">
          {meetings.map((m) => (
            <div key={m.id} className="rounded-md border p-4 space-y-1">
              <p className="font-medium">{m.title}</p>
              <p className="text-sm text-muted-foreground">{m.heldAt ?? "日期未设置"}</p>
              <div className="flex gap-2 mt-2">
                <Link
                  href={`/projects/${projectId}/meetings/${m.id}`}
                  className="text-sm text-primary hover:underline"
                >
                  查看详情 →
                </Link>
              </div>
            </div>
          ))}
        </div>
```

需要将 `projectId` 从 `params` 中解构出来供上方使用（已有）。

- [ ] **Step 5: 运行全量测试**

```bash
npm test
```
Expected: all tests pass

- [ ] **Step 6: Commit**

```bash
git add src/components/kanban-board.tsx \
        src/app/inbox/inbox-client.tsx \
        src/app/projects/\[id\]/meetings/page.tsx
git commit -m "feat: mobile responsive — kanban scroll, inbox card view, meetings card view"
```

---

## Track C: 前端功能（依赖 Track A 完成）

---

### Task 6 [Track C]: 项目归档 UI — 卡片菜单 + 归档页

**Files:**
- Run: `npx shadcn@latest add dropdown-menu`
- Modify: `src/app/projects/page.tsx`
- Create: `src/app/projects/archived/page.tsx`

- [ ] **Step 1: 安装 DropdownMenu 组件**

```bash
npx shadcn@latest add dropdown-menu
```
Expected: `src/components/ui/dropdown-menu.tsx` 创建成功

- [ ] **Step 2: 修改 projects/page.tsx — 添加归档菜单**

完整替换 `src/app/projects/page.tsx`：

```tsx
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadAppData } from "@/lib/data/server";
import type { DbProject } from "@/lib/data/server";
import { CreateProjectPanel } from "./create-project-panel";
import { ArchiveProjectButton } from "./archive-project-button";

function ProjectCard({
  project,
  stats,
}: {
  project: DbProject;
  stats: {
    inProgress: number;
    todo: number;
    overdue: number;
    goals: { id: string; title: string; progress: number }[];
  };
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className={cn("mt-1 h-3 w-3 shrink-0 rounded-full", project.color)} />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg truncate">{project.name}</CardTitle>
              <Badge variant="outline">{project.groupLabel}</Badge>
            </div>
            {project.description && (
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                {project.description}
              </p>
            )}
          </div>
          <ArchiveProjectButton projectId={project.id} projectName={project.name} />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-3 text-sm">
          <span>进行中 <strong>{stats.inProgress}</strong></span>
          <span>待办 <strong>{stats.todo}</strong></span>
          {stats.overdue > 0 && (
            <span className="text-destructive">逾期 <strong>{stats.overdue}</strong></span>
          )}
        </div>
        {stats.goals.map((g) => (
          <div key={g.id} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="truncate">{g.title}</span>
              <span>{g.progress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${g.progress}%` }} />
            </div>
          </div>
        ))}
        <Link
          href={`/projects/${project.id}/board`}
          className={buttonVariants({ size: "sm" })}
        >
          进入看板
        </Link>
      </CardContent>
    </Card>
  );
}

export default async function ProjectsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { projects, allTasks, allGoals } = await loadAppData();
  const groups = ["工作", "个人", "副业"] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">全部项目</h2>
          <p className="text-muted-foreground">数据持久化在本地 SQLite · 支持手动或 AI 辅助新建</p>
        </div>
        <CreateProjectPanel />
      </div>

      {groups.map((group) => {
        const list = projects.filter((p) => p.groupLabel === group);
        if (list.length === 0) return null;
        return (
          <section key={group}>
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{group}</h3>
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((p) => {
                const tasks = allTasks.filter((t) => t.projectId === p.id);
                const goals = allGoals.filter((g) => g.projectId === p.id);
                return (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    stats={{
                      inProgress: tasks.filter((t) => t.status === "in_progress").length,
                      todo: tasks.filter((t) => t.status === "todo").length,
                      overdue: tasks.filter(
                        (t) => t.status !== "done" && t.dueDate && t.dueDate < today,
                      ).length,
                      goals: goals.map((g) => ({ id: g.id, title: g.title, progress: g.progress })),
                    }}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: 创建 ArchiveProjectButton 客户端组件**

```tsx
// src/app/projects/archive-project-button.tsx
"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ArchiveProjectButton({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const router = useRouter();

  const archive = async () => {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "archive" }),
    });
    if (!res.ok) {
      toast.error("归档失败");
      return;
    }
    toast.success(`「${projectName}」已归档`);
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="更多操作"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
            <circle cx="8" cy="3" r="1.5" />
            <circle cx="8" cy="8" r="1.5" />
            <circle cx="8" cy="13" r="1.5" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={archive} className="text-destructive focus:text-destructive">
          归档项目
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

- [ ] **Step 4: 创建归档项目页**

```tsx
// src/app/projects/archived/page.tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";
import { RestoreProjectButton } from "./restore-project-button";

export default async function ArchivedProjectsPage() {
  await ensureDbReady();
  const projects = await new ProjectService(getDb()).listArchived();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">归档项目</h2>
        <p className="text-muted-foreground">归档项目不参与日常视图，可随时恢复</p>
      </div>

      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无归档项目。</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="opacity-75">
              <CardHeader>
                <div className="flex items-start gap-3">
                  <span className={cn("mt-1 h-3 w-3 shrink-0 rounded-full", p.color)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg truncate">{p.name}</CardTitle>
                      <Badge variant="outline">{p.groupLabel}</Badge>
                    </div>
                    {p.description && (
                      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                        {p.description}
                      </p>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <RestoreProjectButton projectId={p.id} projectName={p.name} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: 创建 RestoreProjectButton**

```tsx
// src/app/projects/archived/restore-project-button.tsx
"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function RestoreProjectButton({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const router = useRouter();

  const restore = async () => {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore" }),
    });
    if (!res.ok) {
      toast.error("恢复失败");
      return;
    }
    toast.success(`「${projectName}」已恢复`);
    router.refresh();
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={restore}>
      恢复项目
    </Button>
  );
}
```

- [ ] **Step 6: 运行全量测试**

```bash
npm test
```
Expected: all tests pass

- [ ] **Step 7: Commit**

```bash
git add src/app/projects/page.tsx \
        src/app/projects/archive-project-button.tsx \
        src/app/projects/archived/page.tsx \
        src/app/projects/archived/restore-project-button.tsx \
        src/components/ui/dropdown-menu.tsx
git commit -m "feat: project archive/restore UI — card menu, archived page, sidebar link"
```

---

### Task 7 [Track C]: 提案收件箱忽略按钮

**Files:**
- Modify: `src/app/inbox/inbox-client.tsx`

- [ ] **Step 1: 在 inbox-client.tsx 添加 ignoreBatch 函数和按钮**

在 `applyBatch` 函数后，添加 `ignoreBatch`：

```tsx
  const ignoreBatch = async (batchId: string) => {
    const res = await fetch(`/api/proposals/${batchId}/ignore`, {
      method: "POST",
    });
    if (!res.ok) {
      toast.error("忽略失败");
      return;
    }
    toast.success("已忽略该批提案");
    router.refresh();
  };
```

找到操作区按钮（`<Button onClick={() => applyBatch(batch)}>`），在其前面插入：

```tsx
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => ignoreBatch(batch.id)}
                >
                  忽略整批
                </Button>
```

操作区 `div` 需要 `flex gap-2` 来并排按钮。将：
```tsx
                <Button onClick={() => applyBatch(batch)}>
                  应用选中 ({picked})
                </Button>
```
改为：
```tsx
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => ignoreBatch(batch.id)}
                  >
                    忽略整批
                  </Button>
                  <Button type="button" onClick={() => applyBatch(batch)}>
                    应用选中 ({picked})
                  </Button>
                </div>
```

- [ ] **Step 2: 运行全量测试**

```bash
npm test
```
Expected: all tests pass

- [ ] **Step 3: Commit**

```bash
git add src/app/inbox/inbox-client.tsx
git commit -m "feat: inbox ignore batch button"
```

---

### Task 8 [Track C]: 目标 CRUD 客户端组件

**Files:**
- Modify: `src/app/projects/[id]/goals/page.tsx`（改为客户端组件）

- [ ] **Step 1: 完整替换 goals/page.tsx**

```tsx
// src/app/projects/[id]/goals/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Goal = {
  id: string;
  title: string;
  successCriteria: string | null;
  progress: number;
};

type EditState = {
  title: string;
  successCriteria: string;
};

export default function GoalsPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCriteria, setNewCriteria] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState>({ title: "", successCriteria: "" });

  const load = async () => {
    const res = await fetch(`/api/projects/${projectId}/goals`);
    if (res.ok) {
      const data = (await res.json()) as Goal[];
      setGoals(data);
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, [projectId]);

  const addGoal = async () => {
    if (!newTitle.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/projects/${projectId}/goals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newTitle.trim(), successCriteria: newCriteria.trim() || undefined }),
    });
    if (res.ok) {
      const goal = (await res.json()) as Goal;
      setGoals((prev) => [...prev, goal]);
      setNewTitle("");
      setNewCriteria("");
      setAdding(false);
      toast.success("目标已添加");
    } else {
      toast.error("添加失败");
    }
    setSaving(false);
  };

  const startEdit = (goal: Goal) => {
    setEditingId(goal.id);
    setEditState({ title: goal.title, successCriteria: goal.successCriteria ?? "" });
  };

  const saveEdit = async (goalId: string) => {
    setSaving(true);
    const res = await fetch(`/api/goals/${goalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editState.title.trim(),
        successCriteria: editState.successCriteria.trim() || undefined,
      }),
    });
    if (res.ok) {
      const updated = (await res.json()) as Goal;
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setEditingId(null);
      toast.success("目标已更新");
    } else {
      toast.error("保存失败");
    }
    setSaving(false);
  };

  const updateProgress = async (goalId: string, progress: number) => {
    const res = await fetch(`/api/goals/${goalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress }),
    });
    if (res.ok) {
      const updated = (await res.json()) as Goal;
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } else {
      toast.error("更新进度失败");
    }
  };

  const deleteGoal = async (goalId: string, title: string) => {
    if (!confirm(`确定删除目标「${title}」？`)) return;
    const res = await fetch(`/api/goals/${goalId}`, { method: "DELETE" });
    if (res.ok) {
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      toast.success("目标已删除");
    } else {
      toast.error("删除失败");
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">加载中…</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">目标与里程碑</h2>
          <p className="text-sm text-muted-foreground">当前项目规划（数据库）</p>
        </div>
        {!adding && (
          <Button type="button" onClick={() => setAdding(true)}>
            + 添加目标
          </Button>
        )}
      </div>

      {adding && (
        <div className="rounded-lg border p-4 space-y-3">
          <div className="space-y-1">
            <Label htmlFor="new-title">目标名称</Label>
            <Input
              id="new-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="例：完成 MVP 版本上线"
              className="text-base"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="new-criteria">成功标准（选填）</Label>
            <Input
              id="new-criteria"
              value={newCriteria}
              onChange={(e) => setNewCriteria(e.target.value)}
              placeholder="例：核心功能通过测试并部署到生产"
              className="text-base"
            />
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={addGoal} disabled={saving || !newTitle.trim()}>
              {saving ? "保存中…" : "保存"}
            </Button>
            <Button type="button" variant="outline" onClick={() => { setAdding(false); setNewTitle(""); setNewCriteria(""); }}>
              取消
            </Button>
          </div>
        </div>
      )}

      {goals.length === 0 && !adding ? (
        <p className="text-sm text-muted-foreground">该项目暂无目标，点击「添加目标」开始。</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <Card key={g.id}>
              <CardHeader className="pb-2">
                {editingId === g.id ? (
                  <div className="space-y-2">
                    <Input
                      value={editState.title}
                      onChange={(e) => setEditState((s) => ({ ...s, title: e.target.value }))}
                      className="text-base font-semibold"
                    />
                    <Input
                      value={editState.successCriteria}
                      onChange={(e) => setEditState((s) => ({ ...s, successCriteria: e.target.value }))}
                      placeholder="成功标准"
                      className="text-base"
                    />
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={() => saveEdit(g.id)} disabled={saving}>
                        保存
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        取消
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{g.title}</CardTitle>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label="编辑"
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M10 2l2 2-7 7H3v-2l7-7z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGoal(g.id, g.title)}
                        className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        aria-label="删除"
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M2 4h10M5 4V2h4v2M6 7v4M8 7v4M3 4l1 8h6l1-8" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-3">
                {g.successCriteria && editingId !== g.id && (
                  <p className="text-sm text-muted-foreground">成功标准：{g.successCriteria}</p>
                )}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>进度</span>
                    <span>{g.progress}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={g.progress}
                    onChange={(e) =>
                      setGoals((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, progress: Number(e.target.value) } : x)),
                      )
                    }
                    onMouseUp={(e) => updateProgress(g.id, Number((e.target as HTMLInputElement).value))}
                    onTouchEnd={(e) => updateProgress(g.id, Number((e.target as HTMLInputElement).value))}
                    className="w-full accent-primary"
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

需要同时在 `/api/projects/[id]/goals/route.ts` 增加 `GET` 方法（供此组件初始化加载），修改该文件添加：

```typescript
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await ensureDbReady();
  const { id: projectId } = await context.params;
  const goals = await new GoalService(getDb()).listByProject(projectId);
  return NextResponse.json(goals);
}
```

- [ ] **Step 2: 运行全量测试**

```bash
npm test
```
Expected: all tests pass

- [ ] **Step 3: Commit**

```bash
git add src/app/projects/\[id\]/goals/page.tsx \
        src/app/api/projects/\[id\]/goals/route.ts
git commit -m "feat: goals page full CRUD — add, edit, progress slider, delete"
```

---

## 最终验证

- [ ] **运行全量测试**

```bash
npm test
```
Expected: all tests pass

- [ ] **TypeScript 编译检查**

```bash
npx tsc --noEmit
```
Expected: 0 errors

- [ ] **推送到远端**

```bash
git push origin main
```
