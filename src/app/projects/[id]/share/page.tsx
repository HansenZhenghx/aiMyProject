import { requireProject } from "@/lib/data/server";
import { ShareClient } from "./share-client";

export default async function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await requireProject(id);
  return <ShareClient projectId={id} projectName={project.name} />;
}
