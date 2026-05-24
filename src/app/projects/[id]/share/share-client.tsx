"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useState } from "react";
import type { ShareTemplateId } from "@/lib/share/types";

const TEMPLATES: { id: ShareTemplateId; label: string }[] = [
  { id: "weekly_digest", label: "项目周报" },
  { id: "meeting_summary", label: "会议纪要精华" },
  { id: "task_list", label: "任务清单" },
  { id: "changes_applied", label: "提案应用摘要" },
];

export function ShareClient({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const router = useRouter();
  const [template, setTemplate] = useState<ShareTemplateId>("weekly_digest");
  const [loading, setLoading] = useState<string | null>(null);

  const preview = () => {
    router.push(
      `/share/preview?templateId=${template}&projectId=${projectId}`,
    );
  };

  const postShare = async (channel: "feishu" | "wechat_manual") => {
    setLoading(channel);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: template, projectId, channel }),
      });
      const data = (await res.json()) as {
        text?: string;
        error?: string;
        feishuSent?: boolean;
      };
      if (!res.ok) {
        toast.error(data.error ?? "操作失败");
        return;
      }
      if (channel === "feishu") {
        toast.success("已发送到飞书 Webhook");
        return;
      }
      if (data.text) {
        await navigator.clipboard.writeText(data.text);
        toast.success("已生成摘要并复制到剪贴板，可打开微信粘贴");
      }
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">转发中心</h2>
        <p className="text-sm text-muted-foreground">
          {projectName} · 飞书自动推送 · 个人微信手动复制（W2）
        </p>
      </div>
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-base">选择模板</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>分享模板</Label>
            <Select
              value={template}
              onValueChange={(v) => v && setTemplate(v as ShareTemplateId)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={preview}>
              预览
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={loading !== null}
              onClick={() => postShare("feishu")}
            >
              {loading === "feishu" ? "发送中…" : "发送到飞书"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading !== null}
              onClick={() => postShare("wechat_manual")}
            >
              {loading === "wechat_manual" ? "生成中…" : "复制到微信"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            「复制到微信」仅记录 ShareLog（wechat_manual），不会自动发消息；请自行粘贴到微信。
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
