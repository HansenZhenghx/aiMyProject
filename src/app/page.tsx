import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DEMO_PROJECT_ID,
  mockGoals,
  mockMeetings,
  mockTasks,
  PRIORITY_COLORS,
} from "@/lib/mock-data";

export default function DashboardPage() {
  const today = "2026-05-24";
  const focusTasks = mockTasks.filter(
    (t) => t.status !== "done" && t.dueDate <= today,
  );
  const recentMeeting = mockMeetings[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">仪表盘</h2>
        <p className="text-muted-foreground">执行 · 规划 · 复盘 三中心一览</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">今日执行 (A)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {focusTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">暂无逾期/今日任务</p>
            ) : (
              focusTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start gap-2 rounded-md border p-2 text-sm"
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[t.priority]}`}
                  />
                  <div>
                    <p className="font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.assignee} · 截止 {t.dueDate}
                    </p>
                  </div>
                </div>
              ))
            )}
            <Link
              href={`/projects/${DEMO_PROJECT_ID}/board`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
            >
              打开看板
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">规划概览 (B)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {mockGoals.map((g) => (
              <div key={g.id} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{g.title}</span>
                  <span className="text-muted-foreground">{g.progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${g.progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{g.criteria}</p>
              </div>
            ))}
            <Link
              href={`/projects/${DEMO_PROJECT_ID}/goals`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
            >
              查看目标
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">近期复盘 (C)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-md border p-3 text-sm">
              <p className="font-medium">{recentMeeting.title}</p>
              <p className="text-xs text-muted-foreground">
                {recentMeeting.heldAt}
                {recentMeeting.hasPdf && (
                  <Badge variant="secondary" className="ml-2">
                    已上传 PDF
                  </Badge>
                )}
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              待审核提案：<strong>3</strong> 条
            </p>
            <div className="flex gap-2">
              <Link
                href="/inbox"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                提案收件箱
              </Link>
              <Link
                href={`/projects/${DEMO_PROJECT_ID}/meetings/${recentMeeting.id}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                会议详情
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
