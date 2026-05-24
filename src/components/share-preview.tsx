"use client";

import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { SharePayload } from "@/lib/share/types";

export function SharePreview({
  text,
  payload,
}: {
  text: string;
  payload?: SharePayload;
}) {
  const copy = () => {
    void navigator.clipboard.writeText(text).then(() => {
      toast.success("已复制，可粘贴到微信");
    });
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <p className="text-center text-xs text-muted-foreground">
        移动端预览 · 个人微信 W2（仅复制，不自动发送）
      </p>
      {payload && (
        <p className="text-center text-sm font-medium text-foreground">
          {payload.title}
        </p>
      )}
      <div className="rounded-xl border bg-card p-4 text-sm leading-relaxed shadow-sm whitespace-pre-wrap">
        {text}
      </div>
      <Button type="button" className="w-full" onClick={copy}>
        一键复制
      </Button>
    </div>
  );
}
