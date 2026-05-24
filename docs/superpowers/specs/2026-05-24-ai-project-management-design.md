# AI 个人工作项目管理系统 — 设计规格书

**版本**: 1.0  
**日期**: 2026-05-24  
**状态**: 已通过（2026-05-24）· 原型已确认（2026-05-24）  

---

## 1. 概述

### 1.1 产品定位

面向个人的 AI 增强型工作项目管理系统。操作者本人通过 Web 应用管理多个项目的执行、规划与知识沉淀；通过**内容转发**向项目协作同事同步工作信息。系统不是多人协作平台，而是「个人指挥中心 + 对外广播」。

### 1.2 三大支柱（并列优先级）

| 支柱 | 名称 | 核心能力 |
|------|------|----------|
| A | 执行中心 | 看板、今日/本周聚焦、任务状态、阻塞与逾期 |
| B | 规划中心 | 项目目标、里程碑、WBS、AI 拆解与排期建议 |
| C | 复盘与知识中心 | 笔记、会议记录、周报、项目知识库、时间线 |

### 1.3 核心闭环

```
会议讨论 → 纪要 PDF → 上传 → AI 结构化抽取
  → 变更提案（任务/目标/知识等）→ 用户确认 → 落库
  → 可选：写回 Obsidian / 飞书推送 / 微信手动转发
```

### 1.4 成功标准（MVP 演示）

1. 创建项目并管理任务与目标。  
2. 上传会议 PDF，AI 生成可审核的变更提案并应用到项目。  
3. 看板与规划视图反映最新状态。  
4. 一键生成分享摘要；飞书 Webhook 自动推送；个人微信复制转发。  
5. 项目笔记与本地 Obsidian 目录保持可配置的同步。

### 1.5 明确不做（YAGNI）

- 多人登录、权限、实时协同编辑  
- 甘特图、工时计费、Jira/GitHub 双向同步  
- 个人微信自动发消息（见 §6.2）  
- 移动端原生 App（Web 响应式即可）

---

## 2. 用户与场景

### 2.1 角色

| 角色 | 说明 |
|------|------|
| 主用户 | 系统唯一操作者：创建项目、审核 AI 提案、管理知识库 |
| 协作同事 | 不登录系统；通过飞书群/个人微信接收转发的摘要与清单 |

### 2.2 典型场景

1. **日常执行**：打开仪表盘查看今日任务，拖拽看板更新状态。  
2. **项目规划**：设定季度目标，AI 拆解为里程碑与任务草案。  
3. **会议后处理**：上传 PDF 纪要，审核 AI 提取的 5 条新任务与 1 项目标调整，确认落库。  
4. **知识沉淀**：在 Obsidian 写讨论记录；系统索引并关联到项目。  
5. **同步同事**：生成周报摘要 → 飞书群自动推送；复制精简版到个人微信发给同事。

---

## 3. 功能规格

### 3.1 执行中心（A）

- 项目看板：列对应任务状态，支持拖拽。  
- 任务字段：标题、描述、状态、优先级、截止日期、负责人（文本，供转发展示）、父任务、阻塞依赖（MVP：单条 `blocked_by`）。  
- 今日/本周聚焦视图：按优先级与截止日期排序。  
- AI：每日站会摘要、阻塞分析、优先级重排建议（提案模式，不自动改库）。

**任务状态机**: `backlog → todo → in_progress → done`（可选 `cancelled`）

### 3.2 规划中心（B）

- 项目目标：Objective + 可选 Key Results（MVP 可简化为「目标描述 + 成功标准」）。  
- 里程碑：关联项目，完成度由下属任务 rollup。  
- WBS：任务树形结构。  
- AI：目标拆解、里程碑排期草案、目标变更 diff（常来自会议抽取）。

### 3.3 复盘与知识中心（C）

- 项目时间线：`ActivityLog` 聚合人工操作与 AI 已应用变更。  
- 周报/月报：基于完成任务、逾期、会议决策自动生成 Markdown。  
- 项目知识库：结构化条目（标题、正文、标签、来源会议 ID）。  
- 会议域：见 §3.4。

### 3.4 会议 → PDF → AI 拆解

#### 3.4.1 流程

| 步骤 | 行为 |
|------|------|
| 1 | 用户创建会议记录，关联项目；可录入 Markdown 要点或关联 Obsidian 笔记 |
| 2 | 用户上传 PDF 会议纪要（可在外部工具生成） |
| 3 | 系统提取文本，创建 `ExtractionJob` |
| 4 | AI 按 Schema 输出结构化条目 + 原文引用 + 置信度 |
| 5 | 条目进入「提案收件箱」，用户勾选后批量应用 |
| 6 | 落库并写 `ActivityLog`；可选触发 Obsidian 写回与飞书推送 |

#### 3.4.2 AI 输出类型

| type | 说明 |
|------|------|
| `new_task` | 新任务草案 |
| `update_task` | 更新已有任务（按标题/ID 匹配，匹配失败标为待人工关联） |
| `goal_adjustment` | 目标/KR 变更 |
| `milestone` | 创建/更新/完成里程碑 |
| `knowledge` | 知识库新条目 |
| `decision` | 决策记录（进入时间线与知识库） |
| `risk` | 风险项（展示于项目概览，MVP 可不单独建表，并入知识库 type=risk） |
| `follow_up` | 跟进项（可映射为任务） |

#### 3.4.3 PDF 处理

- 有文本层：使用 `pdf-parse` 或 `pdf.js` 提取。  
- 扫描件（P1）：Tesseract 或云 OCR，抽取质量低时 UI 标红。  
- 长文档：按页/章节分块后分批 LLM 抽取，再合并去重。  
- 每条提案尽量附带 `sourceSpans: { page, excerpt }` 供审核对照。

#### 3.4.4 提案审核原则

- **所有** AI 触发的写库操作必须先进入 `AIProposal`（`pending → applied | rejected`）。  
- 用户可部分应用一个 batch 内的条目。  
- 应用后生成人类可读的变更摘要，可供转发使用。

### 3.5 Obsidian 关联

#### 3.5.1 配置

- 全局设置：`obsidianVaultAbsolutePath`（本机绝对路径）。  
- 每项目：`obsidianFolder`（vault 内相对路径，如 `Projects/客户A/`）。

#### 3.5.2 笔记模式

| syncMode | 说明 |
|----------|------|
| `linked` | 正文以 Obsidian `.md` 为 Source of Truth；系统存元数据与路径 |
| `system_only` | 仅存在数据库，不写 vault |

#### 3.5.3 Frontmatter 约定

```yaml
---
pm_id: <project_uuid>
pm_note_id: <note_uuid>
pm_type: meeting_notes | spec | decision | general
pm_updated: <ISO8601>
---
```

#### 3.5.4 同步策略

| 策略 | 行为 |
|------|------|
| `obsidian_authoritative` | 定时/文件监听读取 vault；系统展示以文件为准 |
| `system_authoritative` | 系统编辑后写回 `.md`，更新 `pm_updated` |

**冲突处理**：比较文件 `mtime` 与 frontmatter `pm_updated`；冲突时 UI 展示 diff，用户选择保留方或手动合并。MVP 默认每笔记单一权威来源，不做自动合并。

#### 3.5.5 文件监听

- 使用 `chokidar` 监听项目 mapped 文件夹；变更 debounce 后刷新索引。  
- P1：对 linked 笔记建本地向量索引供 RAG 问答。

### 3.6 内容转发

#### 3.6.1 飞书（自动）

- 配置：Incoming Webhook URL（`IntegrationConfig` 加密存储）。  
- 支持：项目周报摘要、会议纪要精华、任务包清单、提案应用后的变更通知。  
- 消息格式：飞书 post / 富文本 Markdown 子集；单条消息长度超限时分片发送。

#### 3.6.2 个人微信（W2 — 手动）

**决策**：不使用非官方 hook；不实现自动向个人微信发消息。

实现方式：

1. **分享预览页**：渲染适合手机的纯文本/Markdown 摘要。  
2. **一键复制**：复制到剪贴板（含任务清单、链接说明）。  
3. **可选**：生成短图（P2，html-to-image）便于长按保存转发。  

用户自行打开微信粘贴或转发给同事。

#### 3.6.3 分享内容模型

```typescript
interface SharePayload {
  title: string;
  summary: string;
  sections: { heading: string; body: string }[];
  links?: { label: string; url: string }[];
  generatedAt: string;
  projectId: string;
}
```

#### 3.6.4 分享模板（MVP）

| 模板 ID | 用途 |
|---------|------|
| `weekly_digest` | 项目周报 |
| `meeting_summary` | 单次会议精华 |
| `task_list` | 选中任务清单 |
| `changes_applied` | 本次提案应用摘要 |

`ShareLog` 记录每次分享的目标渠道、模板、时间，不记录微信侧是否已发。

---

## 4. 系统架构

### 4.1 推荐方案：全栈单体（本机优先）

- **框架**：Next.js 15 + TypeScript（App Router）  
- **数据库**：SQLite（开发）/ PostgreSQL（可选生产）  
- **ORM**：Drizzle  
- **UI**：shadcn/ui + Tailwind  
- **AI**：Vercel AI SDK 或 OpenAI SDK + Zod 结构化输出  
- **部署**：Docker Compose，挂载 Obsidian vault 与 `storage/`

### 4.2 逻辑分层

```
Web UI
  → API Routes (REST 或 tRPC)
    → Domain Services (Project, Task, Meeting, Knowledge)
    → AI Orchestrator (context, intent, extract, propose)
    → Adapters (ObsidianBridge, ShareAdapter[Feishu], PdfExtractor)
    → Database + File Storage
```

### 4.3 架构图

```mermaid
flowchart TB
    subgraph ui [Web UI]
        Dashboard[三中心仪表盘]
        Meeting[会议与 PDF]
        Inbox[提案收件箱]
        Share[转发中心]
    end

    subgraph app [Application]
        PM[项目管理域]
        MeetingSvc[会议服务]
        AIOrch[AI 编排]
        Extract[PDF 提取]
        ObsBridge[Obsidian Bridge]
        ShareSvc[分享服务]
    end

    subgraph external [External]
        DB[(SQL DB)]
        Store[PDF Storage]
        Vault[Obsidian Vault]
        Feishu[飞书 Webhook]
        LLM[LLM API]
    end

    ui --> app
    PM --> DB
    MeetingSvc --> Extract
    Extract --> AIOrch
    AIOrch --> LLM
    AIOrch --> PM
    ObsBridge --> Vault
    ShareSvc --> Feishu
    MeetingSvc --> Store
```

### 4.4 边界原则

1. **AI 不直接写库**：只产出 `AIProposal` JSON。  
2. **ShareSvc** 只负责格式化与发送，不含业务规则。  
3. **Obsidian 读写** 仅经 `ObsidianBridge`。  
4. **PDF 解析** 与 **LLM 抽取** 分离，便于单独测试与替换 OCR。

### 4.5 AI 编排

```
User Input / PDF Text
  → Context Builder（项目快照 + 近期任务 + 目标 + 最近会议）
  → Intent Router（chat | plan | summarize | extract_meeting | mutate）
  → LLM + Tool/Function Calling
  → Zod 校验的结构化输出
  → AIProposal 持久化
  → 用户审核 → Domain Service 事务写库
```

**Prompt 分层**：`system`（角色、Schema、禁止臆造 ID）+ `project_context`（结构化快照）+ `user`。

---

## 5. 数据模型

### 5.1 核心实体

```
Workspace (单用户默认一个)
  └── Project
        ├── Goal / KeyResult
        ├── Milestone
        ├── Task
        ├── Note
        ├── KnowledgeEntry
        ├── Meeting
        ├── ActivityLog
        └── IntegrationConfig

Meeting
  ├── rawNotesMarkdown
  ├── pdfAssetId → DocumentAsset
  ├── extractionJobId
  └── linkedProposalBatchId

DocumentAsset
  ├── filename, mimeType, storagePath
  ├── parseStatus: pending | success | failed
  └── extractedTextPath (optional cache)

AIProposal
  ├── batchId, projectId, meetingId?
  ├── items: JSON (typed array per §3.4.2)
  ├── status: pending | partial | applied | rejected
  └── appliedAt, appliedBy

ShareLog
  ├── channel: feishu | wechat_manual
  ├── templateId, payloadSnapshot
  └── createdAt

IntegrationConfig
  ├── type: feishu_webhook | obsidian
  └── encryptedCredentials JSON
```

### 5.2 Task 字段（完整）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | uuid | |
| projectId | uuid | |
| parentId | uuid? | WBS |
| blockedById | uuid? | |
| title | string | |
| description | text? | |
| status | enum | |
| priority | enum | low/normal/high/urgent |
| assignee | string? | 协作人显示名 |
| dueDate | date? | |
| milestoneId | uuid? | |

---

## 6. 界面信息架构

```
/ 仪表盘
  ├── 今日执行（A）
  ├── 规划概览（B）
  └── 近期复盘（C）+ 待审核提案数

/projects/:id
  ├── 看板 | 列表
  ├── 目标与里程碑
  ├── 会议（列表 → 详情 → 上传 PDF → 审核）
  ├── 知识库
  ├── 笔记（linked / 内置）
  └── 转发

/inbox  全局提案收件箱

/settings
  ├── LLM 提供商与 API Key
  ├── Obsidian Vault 路径
  ├── 飞书 Webhook
  └── 分享模板预览
```

---

## 7. 非功能需求

| 类别 | 要求 |
|------|------|
| 隐私 | API Key 仅服务端；支持 Ollama 本地模型 |
| 安全 | Webhook/密钥加密存储；PDF 存本地 volume |
| 可靠性 | 写库事务；LLM 失败可重试；PDF 解析失败保留原文供人工处理 |
| 可测试 | Domain 单测；抽取 Schema 快照测；PdfExtractor 单测 |
| 性能 | 项目上下文快照限制 token；大 PDF 分块 |
| 可访问 | 分享预览页移动端友好（服务 W2 复制转发） |

---

## 8. 实施阶段

| 阶段 | 交付物 | 估时 |
|------|--------|------|
| M1 | 项目/任务/目标/看板 + AI 对话 + 提案确认流 | 3–4 周 |
| M2 | 会议实体、PDF 上传解析、拆解提案、ActivityLog | 3 周 |
| M3 | Obsidian Bridge、frontmatter、冲突 UI | 2–3 周 |
| M4 | 飞书 Webhook、分享中心、微信手动复制流程 | 2 周 |
| M5 | OCR、RAG、定时 digest、分享短图 | 按需 |

**MVP 闭环**：M1 + M2 + M4 最小飞书配置 + W2 复制流程；Obsidian 可 M3 并行或紧接 M2。

---

## 9. 风险登记

| 风险 | 缓解 |
|------|------|
| PDF 版式乱/扫描件 | 原文引用对照；低置信标红；P1 OCR |
| Obsidian 双向冲突 | 单笔记权威策略 + diff UI |
| 个人微信无 API | W2 手动复制，产品内不承诺自动发送 |
| LLM 幻觉任务/目标 | 强制提案审核；sourceSpans |
| 本机 vault 路径变更 | 设置页路径校验 + 启动时检测 |

---

## 10. 已确认决策记录

| 日期 | 决策 |
|------|------|
| 2026-05-24 | 三大支柱 A+B+C 并列 |
| 2026-05-24 | 技术路线：全栈单体 Next.js，本机优先部署 |
| 2026-05-24 | 微信：**W2** — 仅生成摘要 + 手动复制/转发，不做自动发送 |
| 2026-05-24 | 飞书：Webhook 自动推送 |
| 2026-05-24 | Obsidian：目录映射 + frontmatter，支持单向权威与冲突 diff |

---

## 11. 附录：会议抽取 JSON Schema（示意）

```json
{
  "meetingId": "string",
  "items": [
    {
      "type": "new_task",
      "confidence": 0.92,
      "sourceSpans": [{ "page": 2, "excerpt": "..." }],
      "draft": {
        "title": "string",
        "description": "string",
        "assignee": "string?",
        "dueDate": "YYYY-MM-DD?",
        "priority": "normal"
      }
    }
  ]
}
```

---

*审阅通过后，下一步：使用 writing-plans 技能编写实现计划。*
