import { KanbanBoard } from "@/components/kanban-board";
import { ProjectTimeline } from "@/components/project-timeline";
import {
  loadProjectActivity,
  loadProjectTasks,
  requireProject,
} from "@/lib/data/server";

export default async function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireProject(id);
  const tasks = await loadProjectTasks(id);
  const activity = await loadProjectActivity(id);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">看板</h2>
        <p className="text-sm text-muted-foreground">
          点击卡片下方按钮切换状态 · 数据持久化至 SQLite
        </p>
      </div>
      <KanbanBoard tasks={tasks} />
      <ProjectTimeline logs={activity} />
    </div>
  );
}
