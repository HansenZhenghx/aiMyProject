import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { SettingsService } from "@/lib/domain/settings-service";
import { requireProject } from "@/lib/data/server";
import { ProjectNotesClient } from "./project-notes-client";

export default async function NotesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = await params;
  const project = await requireProject(projectId);
  await ensureDbReady();
  const vaultPath = await new SettingsService(getDb()).getObsidianVaultPath();

  return (
    <ProjectNotesClient
      projectId={projectId}
      projectName={project.name}
      obsidianFolder={project.obsidianFolder}
      vaultPath={vaultPath}
    />
  );
}
