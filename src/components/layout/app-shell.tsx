"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PrototypeBanner } from "@/components/prototype-banner";
import { DEMO_PROJECT_ID, mockProject } from "@/lib/mock-data";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const PENDING_PROPOSALS = 3;

const mainNav = [
  { href: "/", label: "仪表盘" },
  { href: "/inbox", label: "提案收件箱", badge: PENDING_PROPOSALS },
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const projectId =
    pathname.match(/\/projects\/([^/]+)/)?.[1] ?? DEMO_PROJECT_ID;
  const inProject = pathname.startsWith("/projects/");

  return (
    <div className="flex min-h-screen flex-col">
      <PrototypeBanner />
      <div className="flex flex-1">
        <aside className="flex w-56 shrink-0 flex-col border-r bg-muted/30 p-4">
          <div className="mb-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              AI 项目管理
            </p>
            <p className="mt-1 text-sm font-semibold">个人工作台</p>
          </div>

          <nav className="space-y-1">
            {mainNav.map((item) => (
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

          <p className="mb-2 mt-8 text-xs font-medium uppercase text-muted-foreground">
            当前项目
          </p>
          <p className="mb-3 truncate text-sm font-medium">{mockProject.name}</p>
          <nav className="space-y-1">
            {projectNav(projectId).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "block rounded-md px-3 py-2 text-sm transition-colors hover:bg-muted",
                  pathname === item.href && "bg-muted font-medium",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="flex flex-1 flex-col">
          {inProject && (
            <header className="border-b px-6 py-3">
              <h1 className="text-lg font-semibold">{mockProject.name}</h1>
              <p className="text-sm text-muted-foreground">
                {mockProject.description}
              </p>
            </header>
          )}
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
