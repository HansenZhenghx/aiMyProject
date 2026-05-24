"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  KANBAN_COLUMNS,
  STATUS_LABELS,
  type TaskStatus,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { PRIORITY_BORDER } from "@/lib/utils/progress-color";

export type KanbanTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignee: string | null;
  dueDate: string | null;
};

const PRIORITY_DOT: Record<string, string> = {
  urgent: "bg-red-500",
  high: "bg-amber-500",
  normal: "bg-blue-400",
  low: "bg-slate-300",
};

const COLUMN_HEADER_COLOR: Record<TaskStatus, string> = {
  backlog: "text-slate-500",
  todo: "text-blue-600",
  in_progress: "text-amber-600",
  done: "text-green-600",
};

export function KanbanBoard({ tasks }: { tasks: KanbanTask[] }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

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
      {KANBAN_COLUMNS.map((status) => {
        const col = byStatus(status);
        return (
          <div key={status} className="flex flex-col gap-2 min-w-[280px] md:min-w-0">
            <div className="flex items-center justify-between">
              <h3 className={cn("text-sm font-semibold", COLUMN_HEADER_COLOR[status])}>
                {STATUS_LABELS[status]}
              </h3>
              <Badge
                variant="outline"
                className={cn("text-xs", col.length > 0 && COLUMN_HEADER_COLOR[status])}
              >
                {col.length}
              </Badge>
            </div>
            {col.map((task) => {
              const isOverdue =
                task.status !== "done" &&
                task.dueDate &&
                task.dueDate < today;
              return (
                <Card
                  key={task.id}
                  className={cn(
                    "shadow-sm overflow-hidden",
                    PRIORITY_BORDER[task.priority] ?? "border-l-4 border-l-slate-200",
                    isOverdue && "bg-red-50 dark:bg-red-950/20",
                  )}
                >
                  <CardHeader className="p-3 pb-1">
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          PRIORITY_DOT[task.priority] ?? "bg-gray-400",
                        )}
                      />
                      <CardTitle className="text-sm leading-snug">
                        {task.title}
                      </CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 p-3 pt-0">
                    <p className={cn("text-xs", isOverdue ? "text-red-500 font-medium" : "text-muted-foreground")}>
                      {task.assignee ?? "—"} · 截止 {task.dueDate ?? "—"}
                      {isOverdue && " ⚠️"}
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
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
