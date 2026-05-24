import { loadAppData } from "@/lib/data/server";
import { AppShell, type SidebarProject } from "./app-shell";

export async function AppShellWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const { projects, pendingProposalCount } = await loadAppData();

  const sidebarProjects: SidebarProject[] = projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    color: p.color,
    groupLabel: p.groupLabel,
    pendingProposals: 0,
  }));

  return (
    <AppShell
      projects={sidebarProjects}
      pendingProposalCount={pendingProposalCount}
    >
      {children}
    </AppShell>
  );
}
