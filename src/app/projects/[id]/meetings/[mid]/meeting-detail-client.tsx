"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mockProposalItems } from "@/lib/mock-data";

export function MeetingDetailClient({
  meetingTitle,
}: {
  meetingTitle: string;
}) {
  const [showExtraction, setShowExtraction] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">{meetingTitle}</h2>
        <p className="text-sm text-muted-foreground">会议详情 · 纪要 PDF 与 AI 抽取</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">上传会议纪要 PDF</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pdf">选择文件</Label>
            <Input id="pdf" type="file" accept=".pdf" disabled />
            <p className="text-xs text-muted-foreground">
              原型模式：上传功能未接入，仅展示 UI
            </p>
          </div>
          <Button
            onClick={() => setShowExtraction(true)}
            type="button"
          >
            模拟 AI 抽取
          </Button>
        </CardContent>
      </Card>

      {showExtraction && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">抽取结果（待审核）</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {mockProposalItems.map((item) => (
              <div
                key={item.index}
                className="rounded-md border p-3 text-sm"
              >
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{item.type}</Badge>
                  <span className="font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">
                    置信度 {(item.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{item.excerpt}</p>
              </div>
            ))}
            <Button
              variant="secondary"
              onClick={() => alert("原型：已加入提案收件箱")}
            >
              全部送入收件箱
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
