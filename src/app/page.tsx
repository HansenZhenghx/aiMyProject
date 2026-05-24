import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getFocusTasksAcrossProjects,
  getProjectStats,
  mockMeetings,
  mockProjects,
  PRIORITY_COLORS,
  totalPendingProposals,
} from "@/lib/mock-data";

export default function DashboardPage() {
  const today = "2026-05-24";
  const focusTasks = getFocusTasksAcrossProjects(today);
  const recentMeetings = [...mockMeetings]
    .sort((a, b) => b.heldAt.localeCompare(a.heldAt))
    .slice(0, 3);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">总览仪表盘</h2>
        <p className="text-muted-foreground">
          跨 {mockProjects.length} 个并行项目 · 执行 · 规划 · 复盘
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {mockProjects.map((p) => {
          const stats = getProjectStats(p.id);
          const avgProgress =
            stats.goals.length > 0
              ? Math.round(
                  stats.goals.reduce((s, g) => s + g.progress, 0) /
                    stats.goals.length,
                )
              : 0;
          return (
            <Link key={p.id} href={`/projects/${p.id}/board`}>
              <Card className="transition-shadow hover:shadow-md">
                <CardHeader className="pb-2">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2.5 w-2.5 rounded-full", p.color)} />
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <Badge variant="outline" className="ml-auto text-xs">
                      {p.group}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  <p>
                    进行中 {stats.inProgress} · 待办 {stats.todo}
                    {stats.overdue > 0 && (
                      <span className="ml-1 text-destructive">
                        · 逾期 {stats.overdue}
                      </span>
                    )}
                  </p>
                  <p className="mt-1">目标均进度 {avgProgress}%</p>
                  {p.pendingProposals > 0 && (
                    <Badge variant="secondary" className="mt-2">
                      {p.pendingProposals} 条待审提案
                    </Badge>
                  )}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              今日执行 (A) — 跨项目聚焦
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {focusTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                所有项目暂无今日/逾期任务
              </p>
            ) : (
              focusTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start gap-2 rounded-md border p-2 text-sm"
                >
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[t.priority]}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      <span className={cn("inline-block h-1.5 w-1.5 rounded-full mr-1 align-middle", t.project.color)} />
                      {t.project.name} · {t.assignee} · 截止 {t.dueDate}
                    </p>
                  </div>
                  <Link
                    href={`/projects/${t.projectId}/board`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    看板
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">待办汇总</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              活跃项目：<strong>{mockProjects.length}</strong>
            </p>
            <p>
              待审核提案：<strong>{totalPendingProposals}</strong>
            </p>
            <Link
              href="/inbox"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "mt-2 w-full",
              )}
            >
              打开收件箱
            </Link>
            <Link
              href="/projects"
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "w-full",
              )}
            >
              管理全部项目
            </Link>
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">近期复盘 (C) — 各项目会议</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-3">
              {recentMeetings.map((m) => {
                const project = mockProjects.find((p) => p.id === m.projectId)!;
                return (
                  <Link
                    key={m.id}
                    href={`/projects/${m.projectId}/meetings/${m.id}`}
                    className="rounded-md border p-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <p className="font-medium">{m.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {project.name} · {m.heldAt}
                    </p>
                    {m.hasPdf && (
                      <Badge variant="secondary" className="mt-2">
                        PDF
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
