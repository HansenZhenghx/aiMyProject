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
import type { InboxBatchView } from "@/lib/data/server";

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

  const applyBatch = async (batch: InboxBatchView) => {
    const indexes = (selected[batch.id] ?? []).filter(
      (i) => !batch.items.find((it) => it.index === i)?.applied,
    );
    if (indexes.length === 0) {
      toast.error("请勾选尚未应用的条目");
      return;
    }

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
                <Button onClick={() => applyBatch(batch)}>
                  应用选中 ({picked})
                </Button>
              </div>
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
                        {(item.confidence * 100).toFixed(0)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          );
        })
      )}
    </div>
  );
}
