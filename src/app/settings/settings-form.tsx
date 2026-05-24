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
