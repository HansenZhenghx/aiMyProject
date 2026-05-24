"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { InboxBatchView } from "@/lib/data/server";
import { progressBarColor } from "@/lib/utils/progress-color";

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-1.5 min-w-[60px]">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", progressBarColor(pct))}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs tabular-nums">{pct}%</span>
    </div>
  );
}

export function InboxClient({ batches }: { batches: InboxBatchView[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Record<string, number[]>>({});

  const toggle = (batchId: string, index: number) => {
    setSelected((prev) => {
      const current = prev[batchId] ?? [];
      const next = current.includes(index)
        ? current.filter((i) => i !== index)
        : [...current, index];
      return { ...prev, [batchId]: next };
    });
  };

  const [pendingBatch, setPendingBatch] = useState<string | null>(null);

  const ignoreBatch = async (batchId: string) => {
    if (!confirm("确认忽略该批全部提案？此操作不可撤销。")) return;
    setPendingBatch(batchId);
    try {
      const res = await fetch(`/api/proposals/${batchId}/ignore`, {
        method: "POST",
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        toast.error(err.error ?? "忽略失败");
        return;
      }

      toast.success("已忽略该批提案");
      setSelected((prev) => { const next = { ...prev }; delete next[batchId]; return next; });
      router.refresh();
    } finally {
      setPendingBatch(null);
    }
  };

  const applyBatch = async (batch: InboxBatchView) => {
    const indexes = (selected[batch.id] ?? []).filter(
      (i) => !batch.items.find((it) => it.index === i)?.applied,
    );
    if (indexes.length === 0) {
      toast.error("请勾选尚未应用的条目");
      return;
    }

    setPendingBatch(batch.id);
    try {
      const res = await fetch(`/api/proposals/${batch.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ indexes }),
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        toast.error(err.error ?? "应用失败");
        return;
      }

      toast.success(`已应用 ${indexes.length} 条到「${batch.projectName}」`);
      setSelected((prev) => ({ ...prev, [batch.id]: [] }));
      router.refresh();
    } finally {
      setPendingBatch(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">提案收件箱</h2>
        <p className="text-muted-foreground">
          汇总所有项目的 AI 提案，审核后写入对应项目（SQLite）
        </p>
      </div>

      {batches.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无待审核提案。可在项目页 AI 助手生成后提交到收件箱。
        </p>
      ) : (
        batches.map((batch) => {
          const picked = selected[batch.id]?.length ?? 0;
          return (
            <div key={batch.id} className="space-y-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{batch.projectName}</p>
                    <Badge variant="outline">{batch.status}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {batch.sourceLabel ?? "AI 提案"} ·{" "}
                    {batch.createdAt.toLocaleString("zh-CN")}
                  </p>
                  <Link
                    href={`/projects/${batch.projectId}/board`}
                    className="text-xs text-primary hover:underline"
                  >
                    打开该项目看板 →
                  </Link>
                </div>
                <div className="flex gap-2">
                  <Button
                    disabled={pendingBatch === batch.id}
                    onClick={() => applyBatch(batch)}
                  >
                    应用选中 ({picked})
                  </Button>
                  <Button
                    variant="outline"
                    disabled={pendingBatch === batch.id}
                    onClick={() => ignoreBatch(batch.id)}
                  >
                    {pendingBatch === batch.id ? "处理中…" : "忽略整批"}
                  </Button>
                </div>
              </div>
              {/* Mobile card view */}
              <div className="space-y-2 sm:hidden">
                {batch.items.map((item) => (
                  <div
                    key={`mob-${batch.id}-${item.index}`}
                    className={cn(
                      "flex items-start gap-3 rounded-md border p-3",
                      item.applied && "opacity-50",
                    )}
                  >
                    <Checkbox
                      disabled={item.applied}
                      checked={
                        item.applied ||
                        (selected[batch.id]?.includes(item.index) ?? false)
                      }
                      onCheckedChange={() => toggle(batch.id, item.index)}
                      className="mt-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-muted-foreground">{item.type}</span>
                        {item.applied && <Badge variant="secondary">已应用</Badge>}
                      </div>
                      <p className="font-medium text-sm mt-0.5">{item.title}</p>
                      {item.excerpt && (
                        <p className="text-xs text-muted-foreground mt-0.5">{item.excerpt}</p>
                      )}
                      <div className="mt-1">
                        <ConfidenceBar value={item.confidence} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Desktop table view */}
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>类型</TableHead>
                      <TableHead>内容</TableHead>
                      <TableHead>置信度</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batch.items.map((item) => (
                      <TableRow
                        key={`${batch.id}-${item.index}`}
                        className={item.applied ? "opacity-50" : undefined}
                      >
                        <TableCell>
                          <Checkbox
                            disabled={item.applied}
                            checked={
                              item.applied ||
                              (selected[batch.id]?.includes(item.index) ?? false)
                            }
                            onCheckedChange={() =>
                              toggle(batch.id, item.index)
                            }
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {item.type}
                          {item.applied && (
                            <Badge variant="secondary" className="ml-1">
                              已应用
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{item.title}</p>
                          {item.excerpt && (
                            <p className="text-xs text-muted-foreground">
                              {item.excerpt}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <ConfidenceBar value={item.confidence} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
