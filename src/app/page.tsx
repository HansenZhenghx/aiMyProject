import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadAppData, loadRecentMeetings } from "@/lib/data/server";
import { PRIORITY_COLORS } from "@/lib/mock-data";

export default async function DashboardPage() {
  const today = "2026-05-24";
  const { projects, allTasks, allGoals, pendingProposalCount } =
    await loadAppData();
  const recentMeetings = await loadRecentMeetings(3);

  const focusTasks = allTasks
    .filter((t) => t.status !== "done" && t.dueDate && t.dueDate <= today)
    .map((t) => ({
      ...t,
      project: projects.find((p) => p.id === t.projectId)!,
    }))
    .filter((t) => t.project)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">总览仪表盘</h2>
        <p className="text-muted-foreground">
          跨 {projects.length} 个并行项目 · 数据来自 SQLite
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const tasks = allTasks.filter((t) => t.projectId === p.id);
          const goals = allGoals.filter((g) => g.projectId === p.id);
          const inProgress = tasks.filter((t) => t.status === "in_progress").length;
          const todo = tasks.filter((t) => t.status === "todo").length;
          const overdue = tasks.filter(
            (t) => t.status !== "done" && t.dueDate && t.dueDate < today,
          ).length;
          const avgProgress =
            goals.length > 0
              ? Math.round(
                  goals.reduce((s, g) => s + g.progress, 0) / goals.length,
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
                      {p.groupLabel}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  <p>
                    进行中 {inProgress} · 待办 {todo}
                    {overdue > 0 && (
                      <span className="ml-1 text-destructive">
                        · 逾期 {overdue}
                      </span>
                    )}
                  </p>
                  <p className="mt-1">目标均进度 {avgProgress}%</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">今日执行 — 跨项目聚焦</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {focusTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无今日/逾期任务</p>
          ) : (
            focusTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-start gap-2 rounded-md border p-2 text-sm"
              >
                <span
                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[t.priority as keyof typeof PRIORITY_COLORS] ?? "bg-gray-400"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.title}</p>
                  <p className="text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "mr-1 inline-block h-1.5 w-1.5 align-middle rounded-full",
                        t.project.color,
                      )}
                    />
                    {t.project.name} · {t.assignee ?? "—"} · 截止 {t.dueDate}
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

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">待办汇总</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              待审核提案：<strong>{pendingProposalCount}</strong>
            </p>
            <Link
              href="/inbox"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
              )}
            >
              打开收件箱
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">近期会议 (C)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentMeetings.length === 0 ? (
              <p className="text-sm text-muted-foreground">暂无会议记录</p>
            ) : (
              recentMeetings.map((m) => (
                <Link
                  key={m.id}
                  href={`/projects/${m.projectId}/meetings/${m.id}`}
                  className="block rounded-md border p-2 text-sm hover:bg-muted/50"
                >
                  <p className="font-medium">{m.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.projectName} · {m.heldAt ?? "—"} · {m.extractionStatus}
                  </p>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
