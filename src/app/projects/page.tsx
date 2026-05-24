import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { loadAppData } from "@/lib/data/server";
import type { DbProject } from "@/lib/data/server";
import { CreateProjectPanel } from "./create-project-panel";
import { ArchiveProjectButton } from "./archive-project-button";

function ProjectCard({
  project,
  stats,
}: {
  project: DbProject;
  stats: {
    inProgress: number;
    todo: number;
    overdue: number;
    goals: { id: string; title: string; progress: number }[];
  };
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className={cn("mt-1 h-3 w-3 rounded-full shrink-0", project.color)} />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">{project.name}</CardTitle>
              <Badge variant="outline">{project.groupLabel}</Badge>
            </div>
            {project.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {project.description}
              </p>
            )}
          </div>
          <ArchiveProjectButton projectId={project.id} projectName={project.name} />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-3 text-sm">
          <span>
            进行中 <strong>{stats.inProgress}</strong>
          </span>
          <span>
            待办 <strong>{stats.todo}</strong>
          </span>
          {stats.overdue > 0 && (
            <span className="text-destructive">
              逾期 <strong>{stats.overdue}</strong>
            </span>
          )}
        </div>
        {stats.goals.map((g) => (
          <div key={g.id} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="truncate">{g.title}</span>
              <span>{g.progress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary"
                style={{ width: `${g.progress}%` }}
              />
            </div>
          </div>
        ))}
        <Link
          href={`/projects/${project.id}/board`}
          className={buttonVariants({ size: "sm" })}
        >
          进入看板
        </Link>
      </CardContent>
    </Card>
  );
}

export default async function ProjectsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { projects, allTasks, allGoals } = await loadAppData();

  const groups = ["工作", "个人", "副业"] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">全部项目</h2>
          <p className="text-muted-foreground">
            数据持久化在本地 SQLite · 支持手动或 AI 辅助新建
          </p>
        </div>
        <CreateProjectPanel />
      </div>

      {groups.map((group) => {
        const list = projects.filter((p) => p.groupLabel === group);
        if (list.length === 0) return null;
        return (
          <section key={group}>
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
              {group}
            </h3>
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((p) => {
                const tasks = allTasks.filter((t) => t.projectId === p.id);
                const goals = allGoals.filter((g) => g.projectId === p.id);
                return (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    stats={{
                      inProgress: tasks.filter(
                        (t) => t.status === "in_progress",
                      ).length,
                      todo: tasks.filter((t) => t.status === "todo").length,
                      overdue: tasks.filter(
                        (t) =>
                          t.status !== "done" &&
                          t.dueDate &&
                          t.dueDate < today,
                      ).length,
                      goals: goals.map((g) => ({
                        id: g.id,
                        title: g.title,
                        progress: g.progress,
                      })),
                    }}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
