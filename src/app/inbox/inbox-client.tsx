"use client";

import { useState } from "react";
import Link from "next/link";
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
import { mockProposalBatches, mockProposalItems } from "@/lib/mock-data";

export function InboxClient() {
  const [selected, setSelected] = useState<number[]>([]);

  const toggle = (index: number) => {
    setSelected((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index],
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">提案收件箱</h2>
        <p className="text-muted-foreground">
          汇总所有项目的 AI 提案，审核后写入对应项目
        </p>
      </div>

      {mockProposalBatches.map((batch) => (
        <div key={batch.id} className="space-y-3 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium">{batch.projectName}</p>
                <Badge variant="outline">{batch.itemCount} 条</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {batch.meetingTitle} · {batch.createdAt}
              </p>
              <Link
                href={`/projects/${batch.projectId}/board`}
                className="text-xs text-primary hover:underline"
              >
                打开该项目看板 →
              </Link>
            </div>
            <Button
              onClick={() => {
                if (selected.length === 0) {
                  alert("请先勾选要应用的条目");
                  return;
                }
                alert(`原型：已应用 ${selected.length} 条至「${batch.projectName}」`);
                setSelected([]);
              }}
            >
              应用选中 ({selected.length})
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
              {mockProposalItems.slice(0, batch.itemCount).map((item) => (
                <TableRow key={`${batch.id}-${item.index}`}>
                  <TableCell>
                    <Checkbox
                      checked={selected.includes(item.index)}
                      onCheckedChange={() => toggle(item.index)}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {item.type}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.excerpt}
                    </p>
                  </TableCell>
                  <TableCell>{(item.confidence * 100).toFixed(0)}%</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  );
}
