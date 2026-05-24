"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  KANBAN_COLUMNS,
  PRIORITY_COLORS,
  STATUS_LABELS,
  type TaskStatus,
} from "@/lib/mock-data";

export type KanbanTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignee: string | null;
  dueDate: string | null;
};

export function KanbanBoard({ tasks }: { tasks: KanbanTask[] }) {
  const router = useRouter();

  const moveTask = async (taskId: string, status: TaskStatus) => {
    await fetch(`/api/tasks?id=${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    router.refresh();
  };

  const byStatus = (status: TaskStatus) =>
    tasks.filter((t) => t.status === status);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4 md:grid md:grid-cols-4">
      {KANBAN_COLUMNS.map((status) => (
        <div key={status} className="flex flex-col gap-2 min-w-[280px] md:min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">{STATUS_LABELS[status]}</h3>
            <Badge variant="outline">{byStatus(status).length}</Badge>
          </div>
          {byStatus(status).map((task) => (
            <Card key={task.id} className="shadow-sm">
              <CardHeader className="p-3 pb-1">
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[task.priority as keyof typeof PRIORITY_COLORS] ?? "bg-gray-400"}`}
                  />
                  <CardTitle className="text-sm leading-snug">
                    {task.title}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 p-3 pt-0">
                <p className="text-xs text-muted-foreground">
                  {task.assignee ?? "—"} · 截止 {task.dueDate ?? "—"}
                </p>
                <div className="flex flex-wrap gap-1">
                  {KANBAN_COLUMNS.filter((s) => s !== task.status).map(
                    (next) => (
                      <button
                        key={next}
                        type="button"
                        onClick={() => moveTask(task.id, next)}
                        className="rounded border px-1.5 py-0.5 text-[10px] hover:bg-muted"
                      >
                        → {STATUS_LABELS[next]}
                      </button>
                    ),
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ))}
    </div>
  );
}
