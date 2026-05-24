import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getProjectStats,
  mockProjects,
  type MockProject,
} from "@/lib/mock-data";

function ProjectCard({ project }: { project: MockProject }) {
  const stats = getProjectStats(project.id);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className={cn("mt-1 h-3 w-3 rounded-full", project.color)} />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">{project.name}</CardTitle>
              <Badge variant="outline">{project.group}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {project.description}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-3 text-sm">
          <span>进行中 <strong>{stats.inProgress}</strong></span>
          <span>待办 <strong>{stats.todo}</strong></span>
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
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href={`/projects/${project.id}/board`}
            className={buttonVariants({ size: "sm" })}
          >
            进入看板
          </Link>
          {project.pendingProposals > 0 && (
            <Link
              href="/inbox"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {project.pendingProposals} 条提案
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ProjectsPage() {
  const byGroup = (group: MockProject["group"]) =>
    mockProjects.filter((p) => p.group === group);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">全部项目</h2>
        <p className="text-muted-foreground">
          并行管理多个项目，侧栏可随时切换当前项目上下文
        </p>
      </div>

      {(["工作", "个人", "副业"] as const).map((group) => {
        const list = byGroup(group);
        if (list.length === 0) return null;
        return (
          <section key={group}>
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">
              {group}
            </h3>
            <div className="grid gap-4 lg:grid-cols-2">
              {list.map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
