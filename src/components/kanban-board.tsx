"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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

const PRIORITY_LABELS: Record<string, string> = {
  urgent: "紧急",
  high: "高",
  normal: "普通",
  low: "低",
};

const COLUMN_HEADER_COLOR: Record<TaskStatus, string> = {
  backlog: "text-slate-500",
  todo: "text-blue-600",
  in_progress: "text-amber-600",
  done: "text-green-600",
};

interface EditForm {
  title: string;
  dueDate: string;
  priority: string;
  assignee: string;
  description: string;
}

export function KanbanBoard({ tasks }: { tasks: KanbanTask[] }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [editTask, setEditTask] = useState<KanbanTask | null>(null);
  const [form, setForm] = useState<EditForm>({
    title: "",
    dueDate: "",
    priority: "normal",
    assignee: "",
    description: "",
  });
  const [saving, setSaving] = useState(false);

  const openEdit = (task: KanbanTask) => {
    setEditTask(task);
    setForm({
      title: task.title,
      dueDate: task.dueDate ?? "",
      priority: task.priority,
      assignee: task.assignee ?? "",
      description: "",
    });
  };

  const handleSave = async () => {
    if (!editTask) return;
    if (!form.title.trim()) {
      toast.error("任务名称不能为空");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks?id=${editTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          dueDate: form.dueDate || null,
          priority: form.priority,
          assignee: form.assignee.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        toast.error(err.error ?? "保存失败");
        return;
      }
      toast.success("已保存");
      setEditTask(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (task: KanbanTask) => {
    if (!confirm(`确认删除任务「${task.title}」？此操作不可撤销。`)) return;
    const res = await fetch(`/api/tasks?id=${task.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("删除失败");
      return;
    }
    toast.success("已删除");
    setEditTask(null);
    router.refresh();
  };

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
    <>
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
                      "shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition-shadow",
                      PRIORITY_BORDER[task.priority] ?? "border-l-4 border-l-slate-200",
                      isOverdue && "bg-red-50 dark:bg-red-950/20",
                    )}
                    onClick={() => openEdit(task)}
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
                      <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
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

      <Dialog open={!!editTask} onOpenChange={(open) => !open && setEditTask(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>编辑任务</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">任务名称</label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="任务名称"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">截止日期</label>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">优先级</label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                {Object.entries(PRIORITY_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">负责人</label>
              <Input
                value={form.assignee}
                onChange={(e) => setForm((f) => ({ ...f, assignee: e.target.value }))}
                placeholder="负责人（可选）"
              />
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => editTask && handleDelete(editTask)}
              className="sm:mr-auto"
            >
              删除任务
            </Button>
            <Button variant="outline" size="sm" onClick={() => setEditTask(null)}>
              取消
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? "保存中…" : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
