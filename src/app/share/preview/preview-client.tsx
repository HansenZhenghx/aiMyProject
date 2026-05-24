"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { SharePreview } from "@/components/share-preview";
import type { SharePayload } from "@/lib/share/types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PreviewClient() {
  const params = useSearchParams();
  const templateId = params.get("templateId") ?? params.get("template");
  const projectId = params.get("projectId");
  const [text, setText] = useState<string | null>(null);
  const [payload, setPayload] = useState<SharePayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!templateId || !projectId) {
      setError("缺少 templateId 或 projectId 参数");
      return;
    }
    void (async () => {
      try {
        const qs = new URLSearchParams({ templateId, projectId });
        const res = await fetch(`/api/share?${qs}`);
        const data = (await res.json()) as {
          text?: string;
          payload?: SharePayload;
          error?: string;
        };
        if (!res.ok) {
          setError(data.error ?? "加载失败");
          return;
        }
        setText(data.text ?? "");
        setPayload(data.payload ?? null);
      } catch {
        setError("无法加载分享预览");
      }
    })();
  }, [templateId, projectId]);

  if (error) {
    return (
      <div className="space-y-4 p-6 text-center">
        <p className="text-sm text-destructive">{error}</p>
        <Link href="/" className={cn(buttonVariants({ variant: "link" }))}>
          返回首页
        </Link>
      </div>
    );
  }

  if (!text) {
    return <p className="p-6 text-center text-sm text-muted-foreground">加载中…</p>;
  }

  return (
    <div className="min-h-screen bg-muted/20 py-6">
      <SharePreview text={text} payload={payload ?? undefined} />
      {projectId && (
        <p className="mt-6 text-center">
          <Link
            href={`/projects/${projectId}/share`}
            className={cn(buttonVariants({ variant: "link", size: "sm" }))}
          >
            返回转发中心
          </Link>
        </p>
      )}
    </div>
  );
}
