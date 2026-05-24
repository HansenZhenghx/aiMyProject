# Design: Dify Migration + Bug Fixes

**Date:** 2026-05-24  
**Branch:** feat/prototype  
**Scope:** 将三处 LLM 直接调用替换为 Dify Workflow API，同时修复分析阶段发现的已知 Bug。

---

## 一、背景与目标

### 问题
当前 LLM 层（`llm-config.ts` / `run-llm.ts` / `parse-model-json.ts`）直接对接第三方兼容接口，引入了大量脆弱逻辑：
- 正则 JSON 解析有 Bug（`stripModelNoise` 标签不匹配）
- Provider 路由硬编码（`inferProviderType`）
- Prompt 改动需要修改代码并重部署

### 目标
- 删除上述三个文件，用本地 Dify（Docker）作为统一 LLM 网关
- 应用侧只保留 Zod 结构校验和业务落库逻辑
- 同步修复已发现的 P0/P1 Bug

---

## 二、架构

### 调用链对比

**现在：**
```
orchestrator/suggest → generateObjectWithLlm
  → llm-config (provider 路由)
  → run-llm (JSON 解析 / coerce / 重试)
  → AI SDK → LLM
```

**改后：**
```
orchestrator/suggest → dify-client (HTTP)
  → Dify Workflow API (本地 Docker)
    └─ Prompt 管理、模型路由、输出格式化 (Dify 侧)
  → Zod 验证 → 落库
```

### 三个 Dify Workflow 职责

| Workflow | 用途 | 输入 | 输出变量 |
|----------|------|------|---------|
| `suggest-project` | AI 辅助建项 | `brief` | `result` (ProjectDraft JSON) |
| `project-chat` | 项目 AI 对话 | `context`, `message` | `result` ({reply, proposals[]} JSON) |
| `meeting-extract` | 会议纪要抽取 | `context`, `document` | `result` (MeetingExtraction JSON) |

所有 Workflow 的 `result` 输出变量必须是合法 JSON 字符串，由 Dify 端保证格式。

---

## 三、文件变更清单

### 删除
```
src/lib/ai/llm-config.ts
src/lib/ai/run-llm.ts
src/lib/ai/parse-model-json.ts
tests/ai/llm-config.test.ts
tests/ai/parse-model-json.test.ts
```

### 新增
```
src/lib/ai/dify-client.ts        Dify API 薄封装
tests/ai/dify-client.test.ts     对应单测
```

### 修改
```
src/lib/domain/settings-service.ts   增加 4 个 Dify key
src/lib/utils/crypto-settings.ts     Dify key 标记为敏感
src/app/api/settings/route.ts        处理新字段
src/app/settings/settings-form.tsx   替换 LLM 配置区为 Dify 配置区
src/lib/ai/orchestrator.ts           换用 dify-client
src/lib/ai/suggest-project.ts        换用 dify-client
tests/ai/suggest-project.test.ts     更新 mock
```

---

## 四、`dify-client.ts` 接口设计

```typescript
export type DifyConfig = {
  baseUrl: string;       // e.g. http://localhost/v1
  keySuggest: string;    // app-xxxx
  keyChat: string;       // app-yyyy
  keyMeeting: string;    // app-zzzz
};

// 从 env 或 SQLite 读取配置
// baseUrl 缺失时返回 null；各 workflow key 可单独缺失（对应场景退回 demo）
export async function resolveDifyConfig(
  db: AppDatabase,
): Promise<DifyConfig | null>

// 各字段均可为空字符串，调用方在使用前检查对应 key 是否存在
// 例: config.keyChat 为空 → runProjectChat 退回 demoChatResponse

// 调用 Dify Workflow blocking 模式，返回 outputs.result 的解析结果
export async function runDifyWorkflow(
  baseUrl: string,
  apiKey: string,
  inputs: Record<string, string>,
): Promise<unknown>

// Dify 错误 → 用户友好中文提示
export function formatDifyError(error: unknown): string
```

#### Dify API 调用细节
- Endpoint: `POST {baseUrl}/workflows/run`
- Headers: `Authorization: Bearer {apiKey}`, `Content-Type: application/json`
- Body: `{ inputs, response_mode: "blocking", user: "pm-app" }`
- 成功响应取 `data.outputs.result`（JSON string）并 `JSON.parse`

#### 错误映射
| HTTP 状态 | 提示 |
|-----------|------|
| 401 | Dify API Key 无效，请检查设置 |
| 404 | Workflow 不存在，请检查 API Key 是否对应正确的应用 |
| 5xx | Dify 服务异常，请确认 Docker 容器正常运行 |
| JSON 解析失败 | Workflow 输出格式异常，请检查 result 变量是否为合法 JSON |

---

## 五、Settings 变更

### 新增 SQLite key（全部加密存储）
```
dify_base_url    → http://localhost/v1
dify_key_suggest → Dify 建项 Workflow 的 API Key
dify_key_chat    → Dify 对话 Workflow 的 API Key
dify_key_meeting → Dify 会议抽取 Workflow 的 API Key
```

### 环境变量优先（可选覆盖）
```
DIFY_BASE_URL
DIFY_KEY_SUGGEST
DIFY_KEY_CHAT
DIFY_KEY_MEETING
```

### 旧 key 处理
`openai_api_key` / `llm_base_url` / `llm_model` 保留在 DB 中不删除（防止已有数据丢失），但从 UI 和代码逻辑中移除。

### 设置页 UI
- 移除 "LLM" Card（OpenAI API Key / Base URL / 模型名称）
- 新增 "Dify" Card：
  - Base URL（明文，默认 `http://localhost/v1`）
  - 建项 Workflow API Key（密文，`app-...`）
  - 对话 Workflow API Key（密文）
  - 会议抽取 Workflow API Key（密文）
  - 各 key 已配置时显示 "已配置 — 输入新 Key 可覆盖，留空则保持不变" placeholder
- Obsidian / 飞书 Card 保持不变

---

## 六、Demo Fallback

`resolveDifyConfig` 返回 `null` 时（任意 key 未配置），`orchestrator.ts` 和 `suggest-project.ts` 继续调用现有的 `demoChatResponse` / `demoExtractMeeting` / `demoSuggestProject`，行为与现在完全一致。

---

## 七、同步修复的 Bug

| # | 位置 | 问题 | 修复方式 |
|---|------|------|---------|
| B1 | `apply-proposal.ts:112` | `update_task` 找不到时 throw 中断整批 | 改为收集错误继续处理，批次结束后统一上报 |
| B2 | `apply-proposal.ts:127` | `goal_adjustment` 静默回退到第一个目标 | 无 goalId 时抛出明确错误，不再静默回退 |
| B3 | `context-builder.ts:28` | 任务截断无提示 | 超过 20 条时在 context 末尾附加 `(仅显示前20条，共N条)` |
| B4 | `suggest/route.ts:19` | 所有错误返回 400 | LLM/Dify 错误返回 502，输入错误保持 400 |
| B5 | `settings-service.ts:88` | 无法清除 API Key / Webhook | 增加 `deleteKey` 方法；敏感字段传入空字符串时执行删除 |
| B6 | `proposals/route.ts:19` | 循环内反复 new ProposalService | 移到 map 外部 |

---

## 八、测试策略

- `tests/ai/dify-client.test.ts`：mock `fetch`，覆盖配置读取、正常调用、401/404/5xx 错误、JSON 解析失败
- `tests/ai/suggest-project.test.ts`：将 mock 从 `run-llm` 换为 `dify-client`
- `tests/domain/apply-proposal.test.ts`：补充 `update_task` 找不到任务时继续处理的用例
- 删除：`tests/ai/llm-config.test.ts`、`tests/ai/parse-model-json.test.ts`

---

## 九、并行执行分工（Subagent）

三条工作线，Track 1 和 Track 3 完全独立可并行；Track 2 依赖 Track 1 完成后执行。

```
Track 1 (Dify 核心层)          Track 3 (Bug 修复)
────────────────────           ─────────────────
dify-client.ts 新增             apply-proposal B1/B2
settings-service 更新           context-builder B3
crypto-settings 更新            suggest/route B4
settings/route 更新             settings-service B5
settings-form UI 更新           proposals/route B6
dify-client.test.ts 新增
        ↓
Track 2 (Orchestration 迁移)
────────────────────────────
orchestrator.ts 更新
suggest-project.ts 更新
suggest-project.test.ts 更新
删除旧文件
```
