import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  getProject,
  getTasksByProject,
  KANBAN_COLUMNS,
  PRIORITY_COLORS,
  STATUS_LABELS,
  type TaskStatus,
} from "@/lib/mock-data";

export default async function BoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!getProject(id)) notFound();

  const tasks = getTasksByProject(id);
  const byStatus = (status: TaskStatus) =>
    tasks.filter((t) => t.status === status);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">看板</h2>
        <p className="text-sm text-muted-foreground">
          仅显示当前项目任务 · 原型为静态展示
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {KANBAN_COLUMNS.map((status) => (
          <div key={status} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">{STATUS_LABELS[status]}</h3>
              <Badge variant="outline">{byStatus(status).length}</Badge>
            </div>
            {byStatus(status).map((task) => (
              <Card key={task.id} className="shadow-sm">
                <CardHeader className="p-3 pb-1">
                  <div className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[task.priority]}`}
                    />
                    <CardTitle className="text-sm leading-snug">
                      {task.title}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0 text-xs text-muted-foreground">
                  <p>{task.assignee}</p>
                  <p>截止 {task.dueDate}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
