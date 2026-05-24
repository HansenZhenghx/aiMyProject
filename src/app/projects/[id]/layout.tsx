import { ProjectAiPanel } from "@/components/project-ai-panel";
import { requireProject } from "@/lib/data/server";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireProject(id);

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">{children}</div>
      <ProjectAiPanel projectId={id} />
    </div>
  );
}
