"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PrototypeBanner } from "@/components/prototype-banner";
import { DEMO_PROJECT_ID } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type SidebarProject = {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  groupLabel: string;
  pendingProposals?: number;
};

const mainNav = (pendingCount: number) => [
  { href: "/", label: "总览仪表盘" },
  { href: "/projects", label: "全部项目" },
  {
    href: "/inbox",
    label: "提案收件箱",
    badge: pendingCount > 0 ? pendingCount : undefined,
  },
  { href: "/settings", label: "设置" },
];

function projectNav(projectId: string) {
  const base = `/projects/${projectId}`;
  return [
    { href: `${base}/board`, label: "看板" },
    { href: `${base}/goals`, label: "目标" },
    { href: `${base}/meetings`, label: "会议" },
    { href: `${base}/knowledge`, label: "知识库" },
    { href: `${base}/notes`, label: "笔记" },
    { href: `${base}/share`, label: "转发" },
  ];
}

export function AppShell({
  children,
  projects,
  pendingProposalCount,
}: {
  children: React.ReactNode;
  projects: SidebarProject[];
  pendingProposalCount: number;
}) {
  const pathname = usePathname();
  const projectId =
    pathname.match(/\/projects\/([^/]+)/)?.[1] ??
    projects[0]?.id ??
    DEMO_PROJECT_ID;
  const currentProject = projects.find((p) => p.id === projectId) ?? projects[0];
  const inProject =
    pathname.startsWith("/projects/") && pathname !== "/projects";

  return (
    <div className="flex min-h-screen flex-col">
      <PrototypeBanner mode="database" />
      <div className="flex flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r bg-muted/30 p-4">
          <div className="mb-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              AI 项目管理
            </p>
            <p className="mt-1 text-sm font-semibold">个人工作台</p>
          </div>

          <nav className="space-y-1">
            {mainNav(pendingProposalCount).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted",
                  pathname === item.href && "bg-muted font-medium",
                )}
              >
                {item.label}
                {item.badge != null && (
                  <Badge variant="secondary">{item.badge}</Badge>
                )}
              </Link>
            ))}
          </nav>

          <p className="mb-2 mt-6 text-xs font-medium uppercase text-muted-foreground">
            我的项目 ({projects.length})
          </p>
          <nav className="max-h-48 space-y-0.5 overflow-y-auto">
            {projects.map((p) => {
              const active = p.id === projectId && inProject;
              return (
                <Link
                  key={p.id}
                  href={`/projects/${p.id}/board`}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted",
                    active && "bg-muted font-medium",
                  )}
                >
                  <span
                    className={cn("h-2 w-2 shrink-0 rounded-full", p.color)}
                  />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {(p.pendingProposals ?? 0) > 0 && (
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {p.pendingProposals}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>

          {inProject && currentProject && (
            <>
              <p className="mb-2 mt-4 text-xs font-medium uppercase text-muted-foreground">
                当前项目菜单
              </p>
              <nav className="space-y-1">
                {projectNav(projectId).map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "block rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-muted",
                      pathname === item.href && "bg-muted font-medium",
                    )}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </>
          )}
        </aside>

        <div className="flex flex-1 flex-col">
          {inProject && currentProject && (
            <header className="flex items-center justify-between border-b px-6 py-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn("h-3 w-3 rounded-full", currentProject.color)}
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-semibold">
                      {currentProject.name}
                    </h1>
                    <Badge variant="outline">{currentProject.groupLabel}</Badge>
                  </div>
                  {currentProject.description && (
                    <p className="text-sm text-muted-foreground">
                      {currentProject.description}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/projects"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                切换项目 →
              </Link>
            </header>
          )}
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
