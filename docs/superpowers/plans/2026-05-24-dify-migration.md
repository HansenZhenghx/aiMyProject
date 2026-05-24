# Dify Migration + Bug Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将项目中的三处 LLM 直接调用替换为本地 Dify Workflow API 调用，同时修复已知 P0/P1 Bug。

**Architecture:** 删除 `llm-config.ts` / `run-llm.ts` / `parse-model-json.ts`，新增薄封装 `dify-client.ts`（HTTP 调用 Dify Workflow blocking API，解析 `outputs.result`，Zod 校验）。Settings 层新增 4 个 Dify 配置 key，UI 替换 LLM Card 为 Dify Card。Track 1（Dify 核心层）与 Track 3（Bug 修复）可并行执行，Track 2（Orchestration 迁移）在 Track 1 完成后执行。

**Tech Stack:** Next.js 16, Drizzle ORM + better-sqlite3, Zod v4, Vitest v4, Dify Workflow API (local Docker `http://localhost/v1`)

---

## 并行执行顺序

```
Track 1 ──────────────────────────────────→ Track 2
  Task 1 → Task 2 → Task 3                   Task 6 → Task 7
Track 3 ─────────────────────────────────→ (独立完成)
  Task 4 → Task 5
```

Track 1 (Task 1-3) 和 Track 3 (Task 4-5) 可同时启动，互不冲突。
Track 2 (Task 6-7) 必须等 Task 3 完成后才能开始。

---

## Track 1: Dify 核心层

### Task 1: Settings 层 — 新增 Dify key + deleteKey 能力

**Files:**
- Modify: `src/lib/utils/crypto-settings.ts`
- Modify: `src/lib/domain/settings-service.ts`

- [ ] **Step 1: 更新 `crypto-settings.ts`，将 Dify key 标记为敏感字段**

完整替换 `src/lib/utils/crypto-settings.ts` 中的 `isSensitiveSettingKey`：

```typescript
export function isSensitiveSettingKey(key: string): boolean {
  return (
    key === "openai_api_key" ||
    key === "feishu_webhook_url" ||
    key === "dify_key_suggest" ||
    key === "dify_key_chat" ||
    key === "dify_key_meeting"
  );
}
```

- [ ] **Step 2: 完整替换 `src/lib/domain/settings-service.ts`**

```typescript
import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import {
  decryptSetting,
  encryptSetting,
  isSensitiveSettingKey,
} from "@/lib/utils/crypto-settings";

const KEYS = {
  obsidianVaultPath: "obsidian_vault_path",
  openaiApiKey: "openai_api_key",
  llmBaseUrl: "llm_base_url",
  llmModel: "llm_model",
  feishuWebhook: "feishu_webhook_url",
  difyBaseUrl: "dify_base_url",
  difyKeySuggest: "dify_key_suggest",
  difyKeyChat: "dify_key_chat",
  difyKeyMeeting: "dify_key_meeting",
} as const;

export class SettingsService {
  constructor(private db: AppDatabase) {}

  async get(key: string): Promise<string | null> {
    const [row] = await this.db
      .select()
      .from(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
    const raw = row?.valueEncrypted ?? null;
    if (!raw) return null;
    return isSensitiveSettingKey(key) ? decryptSetting(raw) : raw;
  }

  async set(key: string, value: string) {
    const stored = isSensitiveSettingKey(key) ? encryptSetting(value) : value;
    await this.db
      .insert(schema.appSettings)
      .values({ key, valueEncrypted: stored })
      .onConflictDoUpdate({
        target: schema.appSettings.key,
        set: { valueEncrypted: stored },
      });
  }

  private async deleteKey(key: string) {
    await this.db
      .delete(schema.appSettings)
      .where(eq(schema.appSettings.key, key));
  }

  async getObsidianVaultPath() { return this.get(KEYS.obsidianVaultPath); }
  async setObsidianVaultPath(path: string) { await this.set(KEYS.obsidianVaultPath, path); }
  async getFeishuWebhook() { return this.get(KEYS.feishuWebhook); }
  async getDifyBaseUrl() { return this.get(KEYS.difyBaseUrl); }
  async getDifyKeySuggest() { return this.get(KEYS.difyKeySuggest); }
  async getDifyKeyChat() { return this.get(KEYS.difyKeyChat); }
  async getDifyKeyMeeting() { return this.get(KEYS.difyKeyMeeting); }

  async getIntegrationSettings() {
    const feishuWebhook = await this.get(KEYS.feishuWebhook);
    const difyKeySuggest = await this.get(KEYS.difyKeySuggest);
    const difyKeyChat = await this.get(KEYS.difyKeyChat);
    const difyKeyMeeting = await this.get(KEYS.difyKeyMeeting);
    return {
      obsidianVaultPath: await this.get(KEYS.obsidianVaultPath),
      difyBaseUrl: await this.get(KEYS.difyBaseUrl),
      difyKeySuggestConfigured: Boolean(difyKeySuggest?.trim()),
      difyKeyChatConfigured: Boolean(difyKeyChat?.trim()),
      difyKeyMeetingConfigured: Boolean(difyKeyMeeting?.trim()),
      feishuWebhookConfigured: Boolean(feishuWebhook?.trim()),
    };
  }

  async saveIntegrationSettings(input: {
    obsidianVaultPath?: string;
    difyBaseUrl?: string;
    difyKeySuggest?: string;
    difyKeyChat?: string;
    difyKeyMeeting?: string;
    feishuWebhook?: string;
  }) {
    if (input.obsidianVaultPath !== undefined) {
      await this.set(KEYS.obsidianVaultPath, input.obsidianVaultPath);
    }
    if (input.difyBaseUrl !== undefined) {
      await this.set(KEYS.difyBaseUrl, input.difyBaseUrl);
    }
    // 敏感 key：传非空字符串 → 保存；传空字符串 → 删除；undefined → 不变
    if (input.difyKeySuggest !== undefined) {
      input.difyKeySuggest.trim()
        ? await this.set(KEYS.difyKeySuggest, input.difyKeySuggest.trim())
        : await this.deleteKey(KEYS.difyKeySuggest);
    }
    if (input.difyKeyChat !== undefined) {
      input.difyKeyChat.trim()
        ? await this.set(KEYS.difyKeyChat, input.difyKeyChat.trim())
        : await this.deleteKey(KEYS.difyKeyChat);
    }
    if (input.difyKeyMeeting !== undefined) {
      input.difyKeyMeeting.trim()
        ? await this.set(KEYS.difyKeyMeeting, input.difyKeyMeeting.trim())
        : await this.deleteKey(KEYS.difyKeyMeeting);
    }
    if (input.feishuWebhook !== undefined) {
      input.feishuWebhook.trim()
        ? await this.set(KEYS.feishuWebhook, input.feishuWebhook.trim())
        : await this.deleteKey(KEYS.feishuWebhook);
    }
  }
}
```

- [ ] **Step 3: 运行现有测试确认无回归**

```bash
npm test
```

预期：全部通过（`llm-config.test.ts` 仍通过，因为 `SettingsService` 接口未变）

- [ ] **Step 4: Commit**

```bash
git add src/lib/utils/crypto-settings.ts src/lib/domain/settings-service.ts
git commit -m "feat: settings-service add Dify keys + deleteKey capability"
```

---

### Task 2: 新增 `dify-client.ts` + 测试

**Files:**
- Create: `src/lib/ai/dify-client.ts`
- Create: `tests/ai/dify-client.test.ts`

- [ ] **Step 1: 先写失败测试 `tests/ai/dify-client.test.ts`**

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createDbConnection } from "@/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { SettingsService } from "@/lib/domain/settings-service";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  DifyApiError,
  formatDifyError,
} from "@/lib/ai/dify-client";

describe("resolveDifyConfig", () => {
  let db: ReturnType<typeof createDbConnection>;

  beforeEach(() => {
    vi.stubEnv("DIFY_BASE_URL", "");
    vi.stubEnv("DIFY_KEY_SUGGEST", "");
    vi.stubEnv("DIFY_KEY_CHAT", "");
    vi.stubEnv("DIFY_KEY_MEETING", "");
    db = createDbConnection(":memory:");
    migrate(db, { migrationsFolder: "./drizzle" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when baseUrl is not configured", async () => {
    const config = await resolveDifyConfig(db);
    expect(config).toBeNull();
  });

  it("reads baseUrl from db settings", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.baseUrl).toBe("http://localhost/v1");
  });

  it("env DIFY_BASE_URL overrides db", async () => {
    vi.stubEnv("DIFY_BASE_URL", "http://env-host/v1");
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://db-host/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.baseUrl).toBe("http://env-host/v1");
  });

  it("returns empty strings for unconfigured keys", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
    });
    const config = await resolveDifyConfig(db);
    expect(config?.keyChat).toBe("");
    expect(config?.keySuggest).toBe("");
    expect(config?.keyMeeting).toBe("");
  });
});

describe("runDifyWorkflow", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns parsed JSON from outputs.result", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { outputs: { result: '{"reply":"ok","proposals":[]}' } },
        }),
        { status: 200 },
      ),
    );
    const result = await runDifyWorkflow("http://localhost/v1", "app-test", {
      message: "hello",
    });
    expect(result).toEqual({ reply: "ok", proposals: [] });
  });

  it("throws DifyApiError on 401", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "bad-key", {}),
    ).rejects.toBeInstanceOf(DifyApiError);
  });

  it("throws DifyApiError on 500", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Internal Server Error", { status: 500 }),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toBeInstanceOf(DifyApiError);
  });

  it("throws when outputs.result is missing", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { outputs: {} } }),
        { status: 200 },
      ),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toThrow("result");
  });

  it("throws on invalid JSON in result", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: { outputs: { result: "not-json" } } }),
        { status: 200 },
      ),
    );
    await expect(
      runDifyWorkflow("http://localhost/v1", "app-test", {}),
    ).rejects.toThrow();
  });
});

describe("formatDifyError", () => {
  it("formats 401 with key invalid message", () => {
    expect(formatDifyError(new DifyApiError(401, "Unauthorized"))).toContain(
      "API Key 无效",
    );
  });

  it("formats 404 with workflow not found message", () => {
    expect(formatDifyError(new DifyApiError(404, "Not found"))).toContain(
      "Workflow 不存在",
    );
  });

  it("formats 5xx with service error message", () => {
    expect(formatDifyError(new DifyApiError(500, "error"))).toContain(
      "Dify 服务异常",
    );
  });

  it("formats connection error", () => {
    const err = new Error("fetch failed ECONNREFUSED");
    expect(formatDifyError(err)).toContain("无法连接");
  });
});
```

- [ ] **Step 2: 运行测试确认全部失败（dify-client 尚不存在）**

```bash
npm test tests/ai/dify-client.test.ts
```

预期：`Cannot find module '@/lib/ai/dify-client'`

- [ ] **Step 3: 创建 `src/lib/ai/dify-client.ts`**

```typescript
import type { AppDatabase } from "@/lib/db/connection";
import { SettingsService } from "@/lib/domain/settings-service";

export type DifyConfig = {
  baseUrl: string;
  keySuggest: string;
  keyChat: string;
  keyMeeting: string;
};

export class DifyApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`Dify API error ${status}: ${body.slice(0, 200)}`);
  }
}

export async function resolveDifyConfig(
  db: AppDatabase,
): Promise<DifyConfig | null> {
  const settings = new SettingsService(db);

  const baseUrl =
    process.env.DIFY_BASE_URL?.trim() ||
    (await settings.getDifyBaseUrl())?.trim() ||
    "";

  if (!baseUrl) return null;

  const keySuggest =
    process.env.DIFY_KEY_SUGGEST?.trim() ||
    (await settings.getDifyKeySuggest())?.trim() ||
    "";
  const keyChat =
    process.env.DIFY_KEY_CHAT?.trim() ||
    (await settings.getDifyKeyChat())?.trim() ||
    "";
  const keyMeeting =
    process.env.DIFY_KEY_MEETING?.trim() ||
    (await settings.getDifyKeyMeeting())?.trim() ||
    "";

  return { baseUrl, keySuggest, keyChat, keyMeeting };
}

export async function runDifyWorkflow(
  baseUrl: string,
  apiKey: string,
  inputs: Record<string, string>,
): Promise<unknown> {
  const response = await fetch(`${baseUrl}/workflows/run`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs,
      response_mode: "blocking",
      user: "pm-app",
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new DifyApiError(response.status, body);
  }

  const data = (await response.json()) as {
    data?: { outputs?: { result?: string } };
  };

  const resultStr = data.data?.outputs?.result;
  if (!resultStr) {
    throw new Error("Dify Workflow 未返回 result 输出变量，请检查 Workflow 配置");
  }

  return JSON.parse(resultStr);
}

export function formatDifyError(error: unknown): string {
  if (error instanceof DifyApiError) {
    if (error.status === 401)
      return "Dify API Key 无效，请检查设置中的 Key 是否正确。";
    if (error.status === 404)
      return "Workflow 不存在，请检查 API Key 是否对应正确的 Dify 应用。";
    if (error.status >= 500)
      return `Dify 服务异常 (${error.status})，请确认 Docker 容器正常运行。`;
  }

  const msg = error instanceof Error ? error.message : String(error);

  if (msg.includes("ECONNREFUSED") || msg.includes("fetch failed")) {
    return "无法连接到 Dify，请确认 Docker 容器正在运行且 Base URL 正确。";
  }
  if (msg.includes("result") || msg.includes("JSON")) {
    return `Workflow 输出格式异常，请检查 Dify 中 result 变量是否为合法 JSON。\n详情：${msg.slice(0, 180)}`;
  }

  return msg;
}
```

- [ ] **Step 4: 运行测试确认全部通过**

```bash
npm test tests/ai/dify-client.test.ts
```

预期：8 个测试全部 PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/dify-client.ts tests/ai/dify-client.test.ts
git commit -m "feat: add dify-client with resolveDifyConfig, runDifyWorkflow, formatDifyError"
```

---

### Task 3: Settings API Route + Settings Form UI

**Files:**
- Modify: `src/app/api/settings/route.ts`
- Modify: `src/app/settings/settings-form.tsx`

- [ ] **Step 1: 更新 `src/app/api/settings/route.ts`**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { SettingsService } from "@/lib/domain/settings-service";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";

export async function GET() {
  await ensureDbReady();
  const settings = await new SettingsService(getDb()).getIntegrationSettings();
  return NextResponse.json(settings);
}

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as {
    obsidianVaultPath?: string;
    difyBaseUrl?: string;
    difyKeySuggest?: string;
    difyKeyChat?: string;
    difyKeyMeeting?: string;
    feishuWebhook?: string;
  };

  if (body.obsidianVaultPath?.trim()) {
    const bridge = new ObsidianBridge(body.obsidianVaultPath.trim());
    try {
      bridge.assertVaultExists();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Vault 路径无效";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  await new SettingsService(getDb()).saveIntegrationSettings(body);
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: 完整替换 `src/app/settings/settings-form.tsx`**

```typescript
"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type SettingsPayload = {
  obsidianVaultPath: string | null;
  difyBaseUrl: string | null;
  difyKeySuggestConfigured?: boolean;
  difyKeyChatConfigured?: boolean;
  difyKeyMeetingConfigured?: boolean;
  feishuWebhookConfigured?: boolean;
};

export function SettingsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [obsidianVaultPath, setObsidianVaultPath] = useState("");
  const [difyBaseUrl, setDifyBaseUrl] = useState("");
  const [difyKeySuggest, setDifyKeySuggest] = useState("");
  const [difyKeyChat, setDifyKeyChat] = useState("");
  const [difyKeyMeeting, setDifyKeyMeeting] = useState("");
  const [suggestConfigured, setSuggestConfigured] = useState(false);
  const [chatConfigured, setChatConfigured] = useState(false);
  const [meetingConfigured, setMeetingConfigured] = useState(false);
  const [feishuWebhook, setFeishuWebhook] = useState("");
  const [feishuConfigured, setFeishuConfigured] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) throw new Error("加载失败");
        const data = (await res.json()) as SettingsPayload;
        setObsidianVaultPath(data.obsidianVaultPath ?? "");
        setDifyBaseUrl(data.difyBaseUrl ?? "");
        setSuggestConfigured(data.difyKeySuggestConfigured ?? false);
        setChatConfigured(data.difyKeyChatConfigured ?? false);
        setMeetingConfigured(data.difyKeyMeetingConfigured ?? false);
        setFeishuConfigured(data.feishuWebhookConfigured ?? false);
      } catch {
        toast.error("无法加载设置");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          obsidianVaultPath,
          difyBaseUrl,
          ...(difyKeySuggest.trim() ? { difyKeySuggest: difyKeySuggest.trim() } : {}),
          ...(difyKeyChat.trim() ? { difyKeyChat: difyKeyChat.trim() } : {}),
          ...(difyKeyMeeting.trim() ? { difyKeyMeeting: difyKeyMeeting.trim() } : {}),
          ...(feishuWebhook.trim() ? { feishuWebhook: feishuWebhook.trim() } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "保存失败");
        return;
      }
      toast.success("设置已保存");
      if (difyKeySuggest.trim()) setSuggestConfigured(true);
      if (difyKeyChat.trim()) setChatConfigured(true);
      if (difyKeyMeeting.trim()) setMeetingConfigured(true);
      if (feishuWebhook.trim()) setFeishuConfigured(true);
      setDifyKeySuggest("");
      setDifyKeyChat("");
      setDifyKeyMeeting("");
      setFeishuWebhook("");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground">加载设置中…</p>;
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dify</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="dify-base">Base URL</Label>
            <Input
              id="dify-base"
              value={difyBaseUrl}
              onChange={(e) => setDifyBaseUrl(e.target.value)}
              placeholder="http://localhost/v1"
            />
            <p className="text-xs text-muted-foreground">
              本地 Docker 默认为 http://localhost/v1
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dify-suggest">建项 Workflow API Key</Label>
            <Input
              id="dify-suggest"
              type="password"
              value={difyKeySuggest}
              onChange={(e) => setDifyKeySuggest(e.target.value)}
              placeholder={
                suggestConfigured
                  ? "已配置 — 输入新 Key 可覆盖，留空则保持不变"
                  : "app-..."
              }
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dify-chat">对话 Workflow API Key</Label>
            <Input
              id="dify-chat"
              type="password"
              value={difyKeyChat}
              onChange={(e) => setDifyKeyChat(e.target.value)}
              placeholder={
                chatConfigured
                  ? "已配置 — 输入新 Key 可覆盖，留空则保持不变"
                  : "app-..."
              }
              autoComplete="off"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dify-meeting">会议抽取 Workflow API Key</Label>
            <Input
              id="dify-meeting"
              type="password"
              value={difyKeyMeeting}
              onChange={(e) => setDifyKeyMeeting(e.target.value)}
              placeholder={
                meetingConfigured
                  ? "已配置 — 输入新 Key 可覆盖，留空则保持不变"
                  : "app-..."
              }
              autoComplete="off"
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Obsidian</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="vault">Vault 绝对路径</Label>
          <Input
            id="vault"
            value={obsidianVaultPath}
            onChange={(e) => setObsidianVaultPath(e.target.value)}
            placeholder="/Users/you/Documents/ObsidianVault"
          />
          <p className="text-xs text-muted-foreground">
            保存时会校验目录是否存在。Dify API Key 在配置 SETTINGS_ENCRYPTION_KEY（≥16 字符）后会加密存储。
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">飞书</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="feishu">Incoming Webhook URL</Label>
          <Input
            id="feishu"
            type="url"
            value={feishuWebhook}
            onChange={(e) => setFeishuWebhook(e.target.value)}
            placeholder={
              feishuConfigured
                ? "已配置 — 输入新 URL 可覆盖，留空则保持不变"
                : "https://open.feishu.cn/..."
            }
          />
        </CardContent>
      </Card>
      <Button type="button" className="w-full" onClick={save} disabled={saving}>
        {saving ? "保存中…" : "保存设置"}
      </Button>
    </>
  );
}
```

- [ ] **Step 3: 运行全量测试**

```bash
npm test
```

预期：全部通过

- [ ] **Step 4: Commit**

```bash
git add src/app/api/settings/route.ts src/app/settings/settings-form.tsx
git commit -m "feat: settings UI replace LLM card with Dify card"
```

---

## Track 3: Bug 修复（与 Track 1 并行）

### Task 4: apply-proposal Bug 修复 (B1 + B2)

**Files:**
- Modify: `src/lib/domain/apply-proposal.ts`
- Modify: `tests/domain/apply-proposal.test.ts`

- [ ] **Step 1: 先在 `tests/domain/apply-proposal.test.ts` 中补充失败测试**

在文件末尾追加（保留现有测试不变）：

```typescript
// 在现有 import 之后，追加以下两个 describe 块

describe("applyProposalItems – B1: update_task not found does not abort batch", () => {
  // 使用文件已有的 db 初始化方式（参考文件现有 beforeEach）
  it("continues applying remaining items when update_task target is missing", async () => {
    // 创建一个真实项目用于测试
    const { db, projectId } = await setupTestProject();

    // 创建提案批次：先一个 update_task（找不到任务），再一个 new_task
    const proposalService = new ProposalService(db);
    const row = await proposalService.createBatch({
      projectId,
      items: [
        {
          type: "update_task",
          confidence: 0.9,
          taskId: "non-existent-task-id",
          patch: { title: "Updated" },
        },
        {
          type: "new_task",
          confidence: 0.9,
          draft: { title: "新任务", priority: "normal" },
        },
      ],
    });

    const result = await applyProposalItems(db, row.id, [0, 1]);

    // B1 修复：第二条 new_task 仍应被应用
    expect(result.applied).toBe(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.index).toBe(0);
  });
});

describe("applyProposalItems – B2: goal_adjustment without goalId throws clearly", () => {
  it("throws with clear message when goalId is absent", async () => {
    const { db, projectId } = await setupTestProject();

    const proposalService = new ProposalService(db);
    const row = await proposalService.createBatch({
      projectId,
      items: [
        {
          type: "goal_adjustment",
          confidence: 0.8,
          patch: { title: "新目标名" },
          // goalId 故意不传
        },
      ],
    });

    const result = await applyProposalItems(db, row.id, [0]);
    expect(result.errors[0]?.message).toMatch(/goalId/);
  });
});
```

注意：先在测试文件顶部确认/补充以下 import（如已存在则跳过），然后添加 `setupTestProject` 辅助函数：

```typescript
// 确认这些 import 存在于文件顶部（不存在则添加）
import { createDbConnection } from "@/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "@/lib/db/schema";
import { ProposalService } from "@/lib/domain/proposal-service";
import { applyProposalItems } from "@/lib/domain/apply-proposal";
```

`setupTestProject` 辅助函数添加在最后一个 import 之后、第一个 describe 之前：

```typescript
async function setupTestProject() {
  const db = createDbConnection(":memory:");
  migrate(db, { migrationsFolder: "./drizzle" });
  // 创建 workspace
  await db.insert(schema.workspaces).values({
    id: "ws-test",
    name: "Test Workspace",
    createdAt: new Date(),
  });
  // 创建 project
  await db.insert(schema.projects).values({
    id: "proj-test",
    workspaceId: "ws-test",
    name: "Test Project",
    groupLabel: "工作",
    color: "bg-blue-500",
    status: "active",
    createdAt: new Date(),
  });
  return { db, projectId: "proj-test" };
}
```

- [ ] **Step 2: 运行新测试确认失败**

```bash
npm test tests/domain/apply-proposal.test.ts
```

预期：B1、B2 两个新测试 FAIL

- [ ] **Step 3: 修改 `src/lib/domain/apply-proposal.ts`**

将 `applyProposalItems` 函数替换为：

```typescript
export async function applyProposalItems(
  db: AppDatabase,
  proposalId: string,
  itemIndexes: number[],
) {
  const proposalService = new ProposalService(db);
  const row = await proposalService.getById(proposalId);
  if (!row) throw new Error("Proposal not found");

  const items = proposalService.parseItems(row);
  const alreadyApplied = new Set(proposalService.getAppliedIndexes(row));
  const toApply = itemIndexes.filter(
    (i) => i >= 0 && i < items.length && !alreadyApplied.has(i),
  );

  const taskService = new TaskService(db);
  const goalService = new GoalService(db);
  const knowledgeService = new KnowledgeService(db);
  const activityLog = new ActivityLogService(db);

  const results: { index: number; entityType: string; entityId?: string }[] = [];
  const errors: { index: number; message: string }[] = [];

  for (const index of toApply) {
    const item = items[index]!;
    try {
      const result = await applyOneItem(item, row.projectId, {
        taskService,
        goalService,
        knowledgeService,
        activityLog,
      });
      results.push({ index, ...result });
    } catch (e) {
      errors.push({
        index,
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const successIndexes = results.map((r) => r.index);
  const mergedApplied = [
    ...new Set([...alreadyApplied, ...successIndexes]),
  ].sort((a, b) => a - b);

  await proposalService.updateAfterApply(proposalId, mergedApplied, items.length);

  return { applied: results.length, results, errors };
}
```

将 `applyOneItem` 中的 `goal_adjustment` case 替换为：

```typescript
case "goal_adjustment": {
  if (item.goalId == null) {
    throw new Error(
      "goal_adjustment: 提案未包含 goalId，无法确定目标。请在 Dify Workflow 中确保输出 goalId 字段。",
    );
  }
  const goal = await goalService.update(item.goalId, item.patch);
  if (!goal) throw new Error(`goal_adjustment: 目标 ${item.goalId} 不存在`);
  await activityLog.log({
    projectId,
    entityType: "goal",
    entityId: goal.id,
    action: "proposal_applied_goal_adjustment",
    payload: item,
  });
  return { entityType: "goal", entityId: goal.id };
}
```

将 `update_task` case 中的 throw 替换（保持原有查找逻辑不变，只改最后一行）：

```typescript
// 原来：
if (!task) throw new Error("update_task: 未找到目标任务");
// 改为：
if (!task) throw new Error("update_task: 未找到目标任务（taskId 或 taskTitle 均未匹配）");
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test tests/domain/apply-proposal.test.ts
```

预期：全部 PASS（包括 B1/B2 新增用例）

- [ ] **Step 5: Commit**

```bash
git add src/lib/domain/apply-proposal.ts tests/domain/apply-proposal.test.ts
git commit -m "fix: apply-proposal batch continues on update_task error (B1), goal_adjustment requires goalId (B2)"
```

---

### Task 5: 其余 Bug 修复 (B3 + B4 + B6)

**Files:**
- Modify: `src/lib/ai/context-builder.ts`
- Modify: `src/app/api/projects/suggest/route.ts`
- Modify: `src/app/api/proposals/route.ts`

- [ ] **Step 1: 修复 `src/lib/ai/context-builder.ts` (B3)**

将 `buildProjectContext` 中的 tasks 部分替换：

```typescript
const allTasks = await new TaskService(db).listByProject(projectId);
const tasksSlice = allTasks.slice(0, 20);

const snapshot = {
  project: {
    id: project.id,
    name: project.name,
    description: project.description,
  },
  goals: goals.map((g) => ({
    id: g.id,
    title: g.title,
    progress: g.progress,
    successCriteria: g.successCriteria,
  })),
  tasks: tasksSlice.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate,
    assignee: t.assignee,
  })),
  ...(allTasks.length > 20
    ? { tasksNote: `（仅显示前20条，共${allTasks.length}条任务）` }
    : {}),
  pendingProposalBatches: pendingForProject.length,
};
```

- [ ] **Step 2: 修复 `src/app/api/projects/suggest/route.ts` (B4)**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { suggestProjectDraft } from "@/lib/ai/suggest-project";

export async function POST(request: NextRequest) {
  await ensureDbReady();
  const body = (await request.json()) as { brief?: string };

  if (!body.brief?.trim()) {
    return NextResponse.json({ error: "brief is required" }, { status: 400 });
  }

  try {
    const draft = await suggestProjectDraft(getDb(), body.brief.trim());
    return NextResponse.json({ draft });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Suggest failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
```

- [ ] **Step 3: 修复 `src/app/api/proposals/route.ts` (B6)**

将 GET handler 中的 `enriched` 计算替换：

```typescript
export async function GET() {
  await ensureDbReady();
  const db = getDb();
  const proposalService = new ProposalService(db);
  const proposals = await proposalService.listPending();
  const projects = await new ProjectService(db).list();
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  const enriched = proposals.map((row) => {
    const items = proposalService.parseItems(row);
    const applied = proposalService.getAppliedIndexes(row);
    const project = projectMap.get(row.projectId);
    return {
      ...row,
      projectName: project?.name ?? row.projectId,
      items: items.map((item, index) => ({
        index,
        type: item.type,
        title: proposalItemTitle(item),
        confidence: item.confidence,
        applied: applied.includes(index),
      })),
    };
  });

  return NextResponse.json(enriched);
}
```

- [ ] **Step 4: 运行全量测试**

```bash
npm test
```

预期：全部 PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/context-builder.ts \
        src/app/api/projects/suggest/route.ts \
        src/app/api/proposals/route.ts
git commit -m "fix: context-builder task truncation hint (B3), suggest 502 on upstream error (B4), proposals service instance (B6)"
```

---

## Track 2: Orchestration 迁移（等 Task 3 完成后执行）

### Task 6: 迁移 orchestrator.ts + suggest-project.ts

**Files:**
- Modify: `src/lib/ai/orchestrator.ts`
- Modify: `src/lib/ai/suggest-project.ts`
- Modify: `tests/ai/suggest-project.test.ts`

- [ ] **Step 1: 完整替换 `src/lib/ai/orchestrator.ts`**

```typescript
import { z } from "zod";
import type { AppDatabase } from "@/lib/db/connection";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  formatDifyError,
} from "@/lib/ai/dify-client";
import {
  proposalItemSchema,
  type ProposalItem,
} from "./schemas/proposal-items";
import {
  meetingExtractionSchema,
  type MeetingExtraction,
} from "./schemas/meeting-extraction";
import { buildProjectContext } from "./context-builder";

const chatResponseSchema = z.object({
  reply: z.string(),
  proposals: z.array(proposalItemSchema).optional(),
});

export type ChatResult = z.infer<typeof chatResponseSchema>;

function demoChatResponse(userMessage: string): ChatResult {
  const taskMatch = userMessage.match(
    /(?:创建|添加|新建)(?:任务)?[：:]\s*(.+)/,
  );
  if (taskMatch?.[1]) {
    const title = taskMatch[1].trim();
    const proposals: ProposalItem[] = [
      {
        type: "new_task",
        confidence: 0.85,
        draft: { title, priority: "normal" },
      },
    ];
    return {
      reply: `已为你生成 1 条任务提案「${title}」。请点击「提交到收件箱」审核后落库。（演示模式：请在设置中配置 Dify API Key）`,
      proposals,
    };
  }
  return {
    reply:
      "我是项目管理助手。你可以说：「创建任务：完成周报」我会生成提案供你审核。\n\n（演示模式：请在「设置」中填写 Dify Workflow API Key 并保存）",
  };
}

export async function runProjectChat(
  db: AppDatabase,
  projectId: string,
  userMessage: string,
): Promise<ChatResult> {
  const dify = await resolveDifyConfig(db);
  if (!dify?.keyChat) {
    return demoChatResponse(userMessage);
  }

  const context = await buildProjectContext(db, projectId);

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keyChat, {
      context,
      message: userMessage,
    });
    return chatResponseSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}

function demoExtractMeeting(text: string): MeetingExtraction {
  const items: MeetingExtraction["items"] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const bullet = line.match(/^[-*•]\s+(.+)/);
    const numbered = line.match(/^\d+[.)]\s+(.+)/);
    const title = bullet?.[1] ?? numbered?.[1];
    if (title) {
      items.push({
        item: {
          type: "new_task",
          confidence: 0.75,
          draft: { title, priority: "normal" },
        },
        sourceSpans: [{ page: 1, excerpt: line.slice(0, 120) }],
      });
    }
  }

  if (items.length === 0 && text.length > 30) {
    items.push({
      item: {
        type: "knowledge",
        confidence: 0.65,
        title: "会议纪要要点",
        content: text.slice(0, 800),
        tags: ["meeting"],
      },
      sourceSpans: [{ page: 1, excerpt: text.slice(0, 120) }],
    });
  }

  if (items.length === 0) {
    items.push({
      item: {
        type: "new_task",
        confidence: 0.5,
        draft: { title: "跟进会议行动项", priority: "normal" },
      },
      sourceSpans: [{ page: 1, excerpt: "（未能解析正文，默认行动项）" }],
    });
  }

  return { items };
}

export async function extractMeeting(
  db: AppDatabase,
  projectId: string,
  documentText: string,
): Promise<MeetingExtraction> {
  const dify = await resolveDifyConfig(db);
  if (!dify?.keyMeeting) {
    return demoExtractMeeting(documentText);
  }

  const context = await buildProjectContext(db, projectId);

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keyMeeting, {
      context,
      document: documentText.slice(0, 12000),
    });
    return meetingExtractionSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}
```

- [ ] **Step 2: 完整替换 `src/lib/ai/suggest-project.ts`**

```typescript
import type { AppDatabase } from "@/lib/db/connection";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  formatDifyError,
} from "@/lib/ai/dify-client";
import {
  projectDraftSchema,
  type ProjectDraft,
} from "@/lib/ai/schemas/project-draft";

const COLOR_BY_GROUP: Record<string, string> = {
  工作: "bg-blue-500",
  个人: "bg-emerald-500",
  副业: "bg-violet-500",
};

function slugForFolder(name: string): string {
  const slug = name
    .trim()
    .slice(0, 32)
    .replace(/[^\w一-龥]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "new-project";
}

function demoSuggestProject(brief: string): ProjectDraft {
  const text = brief.trim();
  let groupLabel: ProjectDraft["groupLabel"] = "工作";
  if (/学习|读书|健身|生活|个人|认证|CKA|考试/.test(text)) groupLabel = "个人";
  else if (/副业|开源|side|freelance|咨询/.test(text)) groupLabel = "副业";

  const firstLine = text.split(/[\n。！？]/)[0]?.trim() ?? "";
  const name =
    firstLine.length > 0 && firstLine.length <= 40
      ? firstLine
      : text.slice(0, 24) || "新项目";

  const folderPrefix =
    groupLabel === "个人"
      ? "Learning"
      : groupLabel === "副业"
        ? "SideProjects"
        : "Projects";

  return {
    name,
    description: text,
    groupLabel,
    color: COLOR_BY_GROUP[groupLabel] ?? "bg-blue-500",
    obsidianFolder: `${folderPrefix}/${slugForFolder(name)}/`,
    goals: [
      {
        title: "达成项目首要成果",
        successCriteria: "关键交付物完成并经自检",
        progress: 0,
      },
    ],
    starterTasks: [
      { title: "梳理项目范围与成功标准", status: "todo", priority: "high" },
      { title: "列出首周行动项", status: "todo", priority: "normal" },
    ],
    aiNote:
      "演示模式：根据你的描述生成的建议草稿，可在创建前修改。（在设置中配置 Dify API Key 后可获得更精细建议）",
  };
}

export async function suggestProjectDraft(
  db: AppDatabase,
  brief: string,
): Promise<ProjectDraft> {
  const trimmed = brief.trim();
  if (!trimmed) throw new Error("请描述你想创建的项目");

  const dify = await resolveDifyConfig(db);
  if (!dify?.keySuggest) {
    return demoSuggestProject(trimmed);
  }

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keySuggest, {
      brief: trimmed,
    });
    return projectDraftSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}
```

- [ ] **Step 3: 更新 `tests/ai/suggest-project.test.ts`**

将现有 mock 从 `run-llm` 改为 `dify-client`，完整替换文件内容：

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createDbConnection } from "@/lib/db/connection";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { SettingsService } from "@/lib/domain/settings-service";
import { suggestProjectDraft } from "@/lib/ai/suggest-project";

describe("suggestProjectDraft", () => {
  let db: ReturnType<typeof createDbConnection>;

  beforeEach(() => {
    db = createDbConnection(":memory:");
    migrate(db, { migrationsFolder: "./drizzle" });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns demo draft when Dify not configured", async () => {
    const draft = await suggestProjectDraft(db, "做一个个人博客网站");
    expect(draft.name).toBeTruthy();
    expect(draft.aiNote).toContain("演示模式");
  });

  it("calls Dify workflow and returns parsed draft when configured", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
      difyKeySuggest: "app-test-key",
    });

    const mockDraft = {
      name: "个人博客",
      groupLabel: "个人",
      color: "bg-blue-500",
      goals: [],
      starterTasks: [],
    };

    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: { outputs: { result: JSON.stringify(mockDraft) } },
        }),
        { status: 200 },
      ),
    );

    const draft = await suggestProjectDraft(db, "做一个个人博客网站");
    expect(draft.name).toBe("个人博客");
    expect(draft.groupLabel).toBe("个人");
  });

  it("throws formatted error when Dify returns 401", async () => {
    await new SettingsService(db).saveIntegrationSettings({
      difyBaseUrl: "http://localhost/v1",
      difyKeySuggest: "app-bad-key",
    });

    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 }),
    );

    await expect(suggestProjectDraft(db, "做项目")).rejects.toThrow(
      "API Key 无效",
    );
  });
});
```

- [ ] **Step 4: 运行全量测试**

```bash
npm test
```

预期：全部 PASS（旧 llm-config/parse-model-json 测试会失败，Task 7 删除它们）

- [ ] **Step 5: Commit**

```bash
git add src/lib/ai/orchestrator.ts src/lib/ai/suggest-project.ts \
        tests/ai/suggest-project.test.ts
git commit -m "feat: migrate orchestrator and suggest-project to dify-client"
```

---

### Task 7: 删除旧文件，最终清理

**Files:**
- Delete: `src/lib/ai/llm-config.ts`
- Delete: `src/lib/ai/run-llm.ts`
- Delete: `src/lib/ai/parse-model-json.ts`
- Delete: `tests/ai/llm-config.test.ts`
- Delete: `tests/ai/parse-model-json.test.ts`

- [ ] **Step 1: 确认旧文件没有残留引用**

```bash
grep -r "llm-config\|run-llm\|parse-model-json" src/ tests/ --include="*.ts" --include="*.tsx"
```

预期：无输出（若有输出，先修复引用再继续）

- [ ] **Step 2: 删除旧文件**

```bash
rm src/lib/ai/llm-config.ts \
   src/lib/ai/run-llm.ts \
   src/lib/ai/parse-model-json.ts \
   tests/ai/llm-config.test.ts \
   tests/ai/parse-model-json.test.ts
```

- [ ] **Step 3: 运行全量测试确认无回归**

```bash
npm test
```

预期：全部 PASS，无任何失败

- [ ] **Step 4: 构建检查（TypeScript 无报错）**

```bash
npm run build 2>&1 | tail -20
```

预期：build 成功，无 TypeScript 错误

- [ ] **Step 5: 最终 Commit**

```bash
git add -A
git commit -m "chore: remove llm-config, run-llm, parse-model-json — replaced by dify-client"
```

- [ ] **Step 6: 推送到 GitHub**

```bash
git push origin feat/prototype
```

---

## 完成后验证清单

- [ ] `npm test` 全绿
- [ ] `npm run build` 无 TypeScript 错误
- [ ] 设置页面 `/settings` 显示 Dify 配置卡，无 LLM 卡
- [ ] 未配置 Dify 时，AI 对话 / 建项 / 会议抽取均回退到演示模式
- [ ] 旧文件 `llm-config.ts` / `run-llm.ts` / `parse-model-json.ts` 不存在
