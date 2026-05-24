"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ExtractionPreviewItem = {
  index: number;
  type: string;
  title: string;
  confidence: number;
  excerpt?: string;
};

export function MeetingDetailClient({
  meetingId,
  projectId,
  meetingTitle,
  heldAt,
  extractionStatus,
  hasPdf,
  linkedProposalId,
}: {
  meetingId: string;
  projectId: string;
  meetingTitle: string;
  heldAt: string | null;
  extractionStatus: string;
  hasPdf: boolean;
  linkedProposalId: string | null;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [preview, setPreview] = useState<ExtractionPreviewItem[] | null>(null);
  const [lastProposalId, setLastProposalId] = useState(linkedProposalId);

  const uploadPdf = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/meetings/${meetingId}/upload`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "上传失败");
        return;
      }
      toast.success("PDF 已上传");
      router.refresh();
    } finally {
      setUploading(false);
    }
  };

  const runExtract = async () => {
    setExtracting(true);
    try {
      const res = await fetch(`/api/meetings/${meetingId}/extract`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        proposalId?: string;
        items?: ExtractionPreviewItem[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "抽取失败");
        return;
      }
      setPreview(data.items ?? []);
      setLastProposalId(data.proposalId ?? null);
      toast.success("已生成提案，请到收件箱审核");
      router.refresh();
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{meetingTitle}</h2>
        <p className="text-sm text-muted-foreground">
          {heldAt ?? "未设日期"} · 状态 {extractionStatus}
          {hasPdf && (
            <Badge variant="secondary" className="ml-2">
              已上传 PDF
            </Badge>
          )}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">上传会议纪要 PDF</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pdf">选择 PDF 文件</Label>
            <Input
              id="pdf"
              type="file"
              accept=".pdf,application/pdf"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadPdf(file);
              }}
            />
          </div>
          <Button
            type="button"
            onClick={runExtract}
            disabled={extracting}
          >
            {extracting ? "AI 抽取中…" : "AI 抽取并生成提案"}
          </Button>
          <p className="text-xs text-muted-foreground">
            上传 PDF 后自动解析文本；也可在创建会议时填写 Markdown 笔记作为抽取来源。
          </p>
        </CardContent>
      </Card>

      {(preview != null || lastProposalId) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">抽取结果</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {preview?.map((item) => (
              <div key={item.index} className="rounded-md border p-3 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{item.type}</Badge>
                  <span className="font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">
                    置信度 {(item.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                {item.excerpt && (
                  <p className="text-xs text-muted-foreground">{item.excerpt}</p>
                )}
              </div>
            ))}
            <div className="flex gap-2">
              <Link
                href="/inbox"
                className={cn(buttonVariants({ variant: "default" }))}
              >
                前往提案收件箱
              </Link>
              {lastProposalId && (
                <Link
                  href={`/projects/${projectId}/board`}
                  className={cn(buttonVariants({ variant: "outline" }))}
                >
                  返回看板
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
