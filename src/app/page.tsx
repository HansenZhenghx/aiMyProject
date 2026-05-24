import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadAppData, loadRecentMeetings } from "@/lib/data/server";
import { PRIORITY_COLORS } from "@/lib/mock-data";
import { progressBarColor, progressTextColor } from "@/lib/utils/progress-color";

export default async function DashboardPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { projects, allTasks, allGoals, pendingProposalCount } =
    await loadAppData();
  const recentMeetings = await loadRecentMeetings(3);

  const totalTasks = allTasks.filter((t) => t.status !== "done").length;
  const doneTasks = allTasks.filter((t) => t.status === "done").length;
  const overdueTasks = allTasks.filter(
    (t) => t.status !== "done" && t.dueDate && t.dueDate < today,
  ).length;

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

      {/* 全局统计数字 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-4 pb-3">
            <p className="text-3xl font-bold text-blue-600">{totalTasks}</p>
            <p className="text-xs text-muted-foreground mt-0.5">进行中任务</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="pt-4 pb-3">
            <p className="text-3xl font-bold text-green-600">{doneTasks}</p>
            <p className="text-xs text-muted-foreground mt-0.5">已完成任务</p>
          </CardContent>
        </Card>
        <Card className={cn("border-l-4", overdueTasks > 0 ? "border-l-red-500" : "border-l-slate-200")}>
          <CardContent className="pt-4 pb-3">
            <p className={cn("text-3xl font-bold", overdueTasks > 0 ? "text-red-500" : "text-slate-400")}>
              {overdueTasks}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">逾期任务</p>
          </CardContent>
        </Card>
        <Card className={cn("border-l-4", pendingProposalCount > 0 ? "border-l-amber-500" : "border-l-slate-200")}>
          <CardContent className="pt-4 pb-3">
            <p className={cn("text-3xl font-bold", pendingProposalCount > 0 ? "text-amber-600" : "text-slate-400")}>
              {pendingProposalCount}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">待审核提案</p>
          </CardContent>
        </Card>
      </div>

      {/* 项目进度卡片 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const tasks = allTasks.filter((t) => t.projectId === p.id);
          const goals = allGoals.filter((g) => g.projectId === p.id);
          const inProgress = tasks.filter((t) => t.status === "in_progress").length;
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
              <Card className="transition-shadow hover:shadow-md overflow-hidden">
                <div className={cn("h-1", p.color)} />
                <CardHeader className="pb-2 pt-3">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", p.color)} />
                    <CardTitle className="text-base truncate">{p.name}</CardTitle>
                    <Badge variant="outline" className="ml-auto text-xs shrink-0">
                      {p.groupLabel}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="pb-3">
                  <div className="flex items-center gap-3 text-sm mb-2">
                    <span className="text-blue-600 font-semibold">{inProgress} 进行中</span>
                    {overdue > 0 && (
                      <span className="text-red-500 font-semibold">{overdue} 逾期</span>
                    )}
                  </div>
                  {goals.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">目标均进度</span>
                        <span className={cn("font-semibold", progressTextColor(avgProgress))}>
                          {avgProgress}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full transition-all", progressBarColor(avgProgress))}
                          style={{ width: `${avgProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* 今日执行 */}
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
                    {t.project.name} · {t.assignee ?? "—"} ·{" "}
                    <span className={t.dueDate && t.dueDate < today ? "text-red-500 font-medium" : ""}>
                      截止 {t.dueDate}
                    </span>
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
              待审核提案：
              <strong className={pendingProposalCount > 0 ? "text-amber-600" : ""}>
                {pendingProposalCount}
              </strong>
            </p>
            <Link
              href="/inbox"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              打开收件箱
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">近期会议</CardTitle>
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
