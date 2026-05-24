"use client";

import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { mockProject } from "@/lib/mock-data";

const TEMPLATE_TITLES: Record<string, string> = {
  weekly_digest: "项目周报",
  meeting_summary: "会议纪要精华",
  task_list: "任务清单",
  changes_applied: "提案应用摘要",
};

export function PreviewClient() {
  const params = useSearchParams();
  const template = params.get("template") ?? "weekly_digest";
  const title = TEMPLATE_TITLES[template] ?? "分享预览";

  const body = `【${mockProject.name}】${title}

摘要：本周完成接口联调与纪要整理，Q2 目标进度 62%。

待办：
· 跟进合同签署（张三，5/28）
· 评审 UI 原型（李四，5/24）

---
由 AI 项目管理系统生成 · 原型模式`;

  const copy = () => {
    void navigator.clipboard.writeText(body).then(() => {
      toast.success("已复制，可粘贴到微信");
    });
  };

  return (
    <div className="mx-auto max-w-md space-y-4 p-4">
      <p className="text-center text-xs text-muted-foreground">
        移动端预览 · 个人微信 W2
      </p>
      <div className="rounded-xl border bg-card p-4 text-sm leading-relaxed shadow-sm whitespace-pre-wrap">
        {body}
      </div>
      <Button className="w-full" onClick={copy}>
        一键复制
      </Button>
    </div>
  );
}
