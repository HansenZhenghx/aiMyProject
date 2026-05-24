# 知识库与笔记重设计

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将 Obsidian Vault 确立为项目知识库的权威来源，笔记模块作为原始资料入口（支持多格式文件上传），AI 分析后经收件箱审核写回 Obsidian，App 知识库视图同步 Obsidian 内容。

**Architecture:** 三层流水线——原始输入（sources/）→ AI 分析 → 审核写回（knowledge/）。所有持久知识存在 Obsidian Vault 文件系统中，App 数据库只保存元数据和同步状态。

**Tech Stack:** Next.js 16 App Router, Drizzle ORM + SQLite, Obsidian Vault（本地文件系统），mammoth（docx 提取），xlsx（excel 提取），pdf-parse（已有），gray-matter（frontmatter），Dify Workflow API

---

## Obsidian Vault 目录结构

```
[project.obsidianFolder]/          例: shedusoftImage/
  sources/
    articles/                      ← 上传的原始文件 (pdf/docx/xlsx/txt)
    *.md                           ← 手写笔记 + 文件文本提取版本
  knowledge/
    [slug]-[noteId].md             ← AI 整理的知识点，每条一个文件
  index.md                         ← 项目概览（可选，不由本系统管理）
```

---

## 数据流

```
笔记页面
  手写 → sources/[slug].md
  上传文件 → 文本提取 → sources/[slug].md
             原始文件 → sources/articles/[filename]
       ↓
AI 整理（手动触发）
  读取 sources/*.md（analysisStatus = 'pending'）
  调用 Dify knowledge-extract workflow
  返回 ProposalItem[] 类型的知识条目
       ↓
收件箱审核（现有流程不变）
  用户确认后 → 写入 Obsidian knowledge/[slug]-[id].md
             → 同步到 App 知识库视图（只存元数据）
       ↓
知识库页面
  读取 Obsidian knowledge/ 目录 + notes 表元数据
  展示 AI 整理的知识点列表
```

---

## 数据库变更

### notes 表（扩展）

新增字段：
- `sourceType`: `"manual" | "upload"` — 来源类型
- `originalFileName`: `text | null` — 上传文件原始文件名
- `mimeType`: `text | null` — 文件 MIME 类型
- `analysisStatus`: `"pending" | "analyzing" | "done"` — AI 分析状态，默认 `"pending"`
- `obsidianArticlePath`: `text | null` — 原始文件在 articles/ 下的相对路径

### knowledge_entries 表

清空现有数据，字段结构保留但增加：
- `obsidianRelativePath`: `text | null` — 对应 Obsidian knowledge/ 文件路径
- `sourceNoteId`: `text | null` — 来源笔记 ID（外键 → notes.id）

---

## 各页面职责

### 笔记页面 `/projects/[id]/notes`

**现有功能保留：** 手写笔记 → 写入 `sources/`，Obsidian 同步

**新增：**
- 文件上传区（拖拽 或 点击），支持 `.pdf .docx .xlsx .txt .md`
- 上传流程：
  1. 原始文件保存到 `sources/articles/[filename]`
  2. 文本提取 → 保存到 `sources/[slug]-[noteId].md`（frontmatter 含 `pm_source_file`）
  3. notes 表写入元数据，`analysisStatus: "pending"`
- 笔记列表每条显示：来源类型标签（手写/PDF/Word/Excel）、分析状态标签（待分析/已分析）
- 「AI 整理」按钮：触发对所有 `pending` 笔记的批量分析，生成提案到收件箱

### 知识库页面 `/projects/[id]/knowledge`

**改为：** 读取 Obsidian `knowledge/` 目录文件列表 + `knowledge_entries` 表元数据

- 展示已通过审核写入的知识点
- 每条知识点展示：标题、来源笔记链接、标签、内容摘要
- 可点击查看 Obsidian 文件全文

### 提案收件箱（现有，不改流程）

应用 `knowledge` 类提案时：
- 写入 Obsidian `knowledge/[slug]-[id].md`（含 frontmatter：`pm_knowledge_id`, `pm_project_id`, `pm_source_note_id`, `tags`）
- 同步 `knowledge_entries` 表（`obsidianRelativePath` 字段记录文件路径）

---

## 文本提取支持

| 格式 | 提取方式 | 依赖 |
|------|---------|------|
| `.pdf` | pdf-parse（已有） | 已安装 |
| `.docx` | mammoth | 需安装 |
| `.xlsx` | xlsx | 需安装 |
| `.txt` | 直接读取 | 无 |
| `.md` | 直接读取 | 无 |

提取结果统一转为 Markdown 文本，写入 `sources/` 目录。

---

## AI 整理 Workflow（Dify）

触发条件：用户在笔记页点击「AI 整理」按钮

输入字段（Dify workflow）：
- `context`：项目上下文（现有 buildProjectContext）
- `content`：sources/*.md 文件文本（合并或逐条）

输出：`ProposalItem[]`（复用现有 schema），类型为 `knowledge` / `decision` / `risk`

Dify workflow key：使用现有 `keyMeeting`，或在设置中新增 `keyKnowledge`（建议新增，逻辑不同）

---

## Obsidian Frontmatter 规范

### sources/ 笔记文件
```yaml
---
pm_id: [projectId]
pm_note_id: [noteId]
pm_type: general | meeting_notes | spec | decision
pm_updated: [ISO timestamp]
pm_source_file: articles/filename.pdf   # 仅上传文件有此字段
pm_analysis_status: pending | done
---
```

### knowledge/ 知识文件
```yaml
---
pm_knowledge_id: [knowledgeEntryId]
pm_project_id: [projectId]
pm_source_note_id: [noteId]             # 来源笔记
pm_type: knowledge | decision | risk
tags: [tag1, tag2]
pm_created: [ISO timestamp]
---
```

---

## 迁移

1. 清空 `knowledge_entries` 表数据（保留表结构）
2. 现有 `notes` 表数据：`analysisStatus` 默认填 `"pending"`，`sourceType` 默认填 `"manual"`
3. 删除 Obsidian Bridge 中对 `pm_id !== projectId` 的过滤限制，改用 frontmatter `pm_note_id` 判断

---

## 不在本次范围内

- Obsidian `knowledge/` 目录的全文搜索
- 知识点之间的关联图谱
- Excel 数据的结构化解析（本次只转文本）
- 自动触发 AI 分析（本次为手动触发）
