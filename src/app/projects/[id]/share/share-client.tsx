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

const TEMPLATES = [
  { id: "weekly_digest", label: "项目周报" },
  { id: "meeting_summary", label: "会议纪要精华" },
  { id: "task_list", label: "任务清单" },
  { id: "changes_applied", label: "提案应用摘要" },
];

export function ShareClient({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [template, setTemplate] = useState("weekly_digest");

  const preview = () => {
    router.push(`/share/preview?template=${template}&projectId=${projectId}`);
  };

  const feishu = () => {
    toast.success("原型：已模拟发送到飞书 Webhook");
  };

  const wechatCopy = () => {
    const text = `【${TEMPLATES.find((t) => t.id === template)?.label}】\n示例项目进展摘要…\n（原型 Mock 文本）`;
    void navigator.clipboard.writeText(text).then(() => {
      toast.success("已复制到剪贴板，可打开微信粘贴发送");
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">转发中心</h2>
        <p className="text-sm text-muted-foreground">
          飞书自动推送 · 个人微信手动复制（W2）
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
              onValueChange={(v) => v && setTemplate(v)}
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
            <Button onClick={preview}>预览</Button>
            <Button variant="secondary" onClick={feishu}>
              发送到飞书
            </Button>
            <Button variant="outline" onClick={wechatCopy}>
              复制到微信
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
