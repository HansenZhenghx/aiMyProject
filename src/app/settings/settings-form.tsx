"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type SettingsPayload = {
  obsidianVaultPath: string | null;
  openaiApiKey: string | null;
  llmBaseUrl: string | null;
  feishuWebhook: string | null;
};

export function SettingsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [obsidianVaultPath, setObsidianVaultPath] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [llmBaseUrl, setLlmBaseUrl] = useState("");
  const [feishuWebhook, setFeishuWebhook] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) throw new Error("加载失败");
        const data = (await res.json()) as SettingsPayload;
        setObsidianVaultPath(data.obsidianVaultPath ?? "");
        setOpenaiApiKey(data.openaiApiKey ?? "");
        setLlmBaseUrl(data.llmBaseUrl ?? "");
        setFeishuWebhook(data.feishuWebhook ?? "");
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
          openaiApiKey,
          llmBaseUrl,
          feishuWebhook,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "保存失败");
        return;
      }
      toast.success("设置已保存");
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
          <CardTitle className="text-base">LLM</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="openai">OpenAI API Key</Label>
            <Input
              id="openai"
              type="password"
              value={openaiApiKey}
              onChange={(e) => setOpenaiApiKey(e.target.value)}
              placeholder="sk-..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="base">Base URL（可选，Ollama）</Label>
            <Input
              id="base"
              value={llmBaseUrl}
              onChange={(e) => setLlmBaseUrl(e.target.value)}
              placeholder="http://localhost:11434/v1"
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
            保存时会校验目录是否存在；也可通过环境变量 OBSIDIAN_VAULT_PATH 预填。API
            Key 与飞书 Webhook 在配置 SETTINGS_ENCRYPTION_KEY（≥16 字符）后会加密存储。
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
            placeholder="https://open.feishu.cn/..."
          />
        </CardContent>
      </Card>
      <Button type="button" className="w-full" onClick={save} disabled={saving}>
        {saving ? "保存中…" : "保存设置"}
      </Button>
    </>
  );
}
