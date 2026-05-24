# Design: Feature Improvements — Archive, Inbox Ignore, Goal Management, Mobile

**Date:** 2026-05-24
**Branch:** main
**Scope:** 四项功能改进：项目归档/恢复、提案忽略、目标 CRUD 管理、全页面移动端适配

---

## 一、背景

基于当前原型使用反馈，补充以下功能：

1. **项目归档**：归档不常用项目，保持工作台整洁；可恢复
2. **提案忽略**：收件箱除"应用"外增加"忽略整批"操作
3. **目标管理**：项目目标页目前纯展示，需支持增删改
4. **移动端适配**：全部页面在手机屏幕（< 640px）上可正常使用

---

## 二、数据层变更

### 2.1 项目归档

`projects.status` 字段已存在（`text, default "active"`），无需 migration。  
合法值扩展为：`"active" | "archived"`。

归档时调用 `ProjectService.archive(id)`，恢复时调用 `ProjectService.restore(id)`，均为 `UPDATE projects SET status = ? WHERE id = ?`。

### 2.2 提案忽略

`aiProposals.status` 合法值扩展为：`"pending" | "partial" | "applied" | "ignored"`。  
无需 migration，SQLite text 字段天然兼容。

忽略时 `UPDATE ai_proposals SET status = 'ignored' WHERE id = ?`。

### 2.3 目标 CRUD

`goals` 表已有完整字段（`id, projectId, title, successCriteria, progress, status`），`GoalService` 已有 `create / update / listByProject`，补充 `delete(id)` 方法。

---

## 三、后端接口变更

### 3.1 项目归档

**新增路由：** `PATCH /api/projects/[id]`

```
Body: { action: "archive" | "restore" }
Response: { ok: true } | { error: string }
```

- 归档：`project.archive(id)` → status = "archived"
- 恢复：`project.restore(id)` → status = "active"
- 归档项目不能 archive 再 archive（幂等即可）

**修改 `ProjectService.list()`**：添加 `WHERE status = 'active'` 过滤，归档项目不出现在任何现有查询中。

**新增 `ProjectService.listArchived()`**：`WHERE status = 'archived'`，供归档页专用。

**修改 `loadAppData()`（`src/lib/data/server.ts`）**：`projects` 已经调用 `projectService.list()`，list() 加过滤后自动生效，无需额外改动。

### 3.2 提案忽略

**新增路由：** `POST /api/proposals/[id]/ignore`

```
Response: { ok: true } | { error: string }
```

- `ProposalService.ignore(id)` → `UPDATE ... SET status = 'ignored'`
- `listPending()` 已过滤 `["pending", "partial"]`，忽略后自动从收件箱消失

### 3.3 目标 CRUD

**新增三条路由：**

| 方法 | 路由 | 说明 |
|------|------|------|
| `POST` | `/api/projects/[id]/goals` | 创建目标 |
| `PATCH` | `/api/goals/[id]` | 更新目标（title / successCriteria / progress） |
| `DELETE` | `/api/goals/[id]` | 删除目标 |

Body schema（POST）：
```json
{ "title": "string (required)", "successCriteria": "string (optional)" }
```

Body schema（PATCH）：
```json
{ "title"?: "string", "successCriteria"?: "string", "progress"?: 0-100 }
```

---

## 四、前端变更

### 4.1 项目归档

**项目卡片（`projects/page.tsx`）**

- 每张 ProjectCard 右上角添加三点菜单（`DropdownMenu`）
- 菜单项：「归档项目」→ 调用 `PATCH /api/projects/[id]`，成功后 `router.refresh()`

**归档项目页（新建 `src/app/projects/archived/page.tsx`）**

- 从 `ProjectService.listArchived()` 加载数据
- 布局与 `projects/page.tsx` 相同，但每张卡片只有「恢复」按钮，无进入看板入口
- 归档项目仍按 groupLabel 分组展示

**侧边栏（`app-shell.tsx`）**

- `mainNav` 数组新增：`{ href: "/projects/archived", label: "归档项目" }`，位置在"全部项目"之后

### 4.2 提案忽略

**收件箱（`inbox/inbox-client.tsx`）**

- 每批提案操作区新增「忽略整批」按钮（`variant="outline"`，灰色次要）
- 点击 → `POST /api/proposals/[id]/ignore` → toast "已忽略" → `router.refresh()`
- 按钮位于「应用选中」左侧

### 4.3 目标管理

**目标页（`projects/[id]/goals/page.tsx`）改为客户端组件**

新增交互：

1. **添加目标**：页面顶部「+ 添加目标」按钮 → 展开内联表单（输入标题 + 成功标准）→ 提交调用 `POST /api/projects/[id]/goals`

2. **编辑目标**：每张 GoalCard 右上角编辑按钮 → 原地切换为可编辑状态（标题 input + 成功标准 textarea）→ 保存调用 `PATCH /api/goals/[id]`

3. **进度更新**：进度条改为 `<input type="range" min=0 max=100>` 滑块，`onMouseUp / onTouchEnd` 时提交 `PATCH /api/goals/[id] { progress }`

4. **删除目标**：每张 GoalCard 删除按钮 → 确认 toast → 调用 `DELETE /api/goals/[id]`

### 4.4 移动端响应式（全部页面）

断点：`sm` = 640px（Tailwind 默认），以下为移动端布局。

**侧边栏 → 顶部抽屉导航**

- 移动端隐藏 `<aside>`（`hidden sm:flex`）
- 顶部添加固定 Header：左侧 Hamburger 按钮 + 应用名，右侧待办徽章
- 点击 Hamburger → `<Sheet>`（shadcn drawer）从左侧滑出，内容与桌面侧边栏相同
- `AppShell` 添加 `isMobileNavOpen` state 控制 Sheet 开关

**主内容区**

- `<main>` padding：桌面 `p-8`，移动端 `p-4`
- 移动端顶部增加 Header 高度占位（`pt-14`）

**各页面适配规则**

| 页面 | 桌面 | 移动端 |
|------|------|--------|
| 项目列表 | `grid lg:grid-cols-2` | 单列 |
| 看板 | 多列并排 | `overflow-x-auto`，每列固定宽 `280px` |
| 目标页 | `grid md:grid-cols-2` | 单列 |
| 收件箱 | Table 布局 | 卡片列表（隐藏 Table，改用 div 卡片） |
| 会议列表 | 表格 | 卡片列表 |
| 设置页 | 居中单列 | 全宽 |
| 创建项目面板 | Sheet 侧边 | 全屏 Sheet |
| 项目 AI 面板 | 侧边浮层 | 底部全宽浮层 |

**触控优化**

- 所有交互按钮最小高度 `min-h-[44px]`
- 表单 input 字号 `text-base`（防 iOS 自动缩放）
- 卡片间距移动端 `gap-3`，桌面 `gap-4`

---

## 五、文件变更清单

### 新增
```
src/app/projects/archived/page.tsx          归档项目页
src/app/api/projects/[id]/route.ts          PATCH archive/restore
src/app/api/proposals/[id]/ignore/route.ts  POST ignore
src/app/api/goals/[id]/route.ts             PATCH / DELETE goal
src/app/api/projects/[id]/goals/route.ts    POST create goal（已有 notes route 同层）
```

### 修改
```
src/lib/domain/project-service.ts           list() 加 active 过滤；新增 archive/restore/listArchived
src/lib/domain/goal-service.ts              新增 delete(id)
src/lib/domain/proposal-service.ts          新增 ignore(id)
src/app/projects/page.tsx                   ProjectCard 加归档菜单
src/app/projects/[id]/goals/page.tsx        改为客户端，全 CRUD 交互
src/app/inbox/inbox-client.tsx              添加忽略按钮
src/components/layout/app-shell.tsx         移动端 Header + Sheet 导航；归档项目菜单项
```

---

## 六、测试策略

- `ProjectService.list()` 单测：归档项目不出现在结果中
- `ProjectService.archive/restore` 单测：状态正确切换
- `ProposalService.ignore()` 单测：status = "ignored" 且不出现在 listPending
- `GoalService.delete()` 单测：正确删除指定目标
- 移动端：手动在 Chrome DevTools 375px 宽度下验证主要页面无错位

---

## 七、并行执行分工

```
Track A (数据 + API)          Track B (移动端适配)
────────────────────          ─────────────────────
project-service 更新           AppShell 响应式改造
goal-service 更新              项目列表页适配
proposal-service 更新          收件箱卡片化适配
PATCH /api/projects/[id]       看板横向滚动
POST  /api/proposals/[id]/ignore  目标页/会议页适配
goal CRUD routes
       ↓
Track C (前端功能，依赖 Track A)
─────────────────────────────
归档项目页 + 侧边栏菜单项
ProjectCard 归档菜单
收件箱忽略按钮
目标页 CRUD 交互
```
