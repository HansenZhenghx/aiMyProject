"use client";

import { use, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { progressBarColor, progressTextColor } from "@/lib/utils/progress-color";

interface GoalRow {
  id: string;
  projectId: string;
  title: string;
  successCriteria: string | null;
  progress: number;
  status: string;
}

export default function GoalsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    successCriteria: "",
    progress: 0,
  });
  const [addForm, setAddForm] = useState({ title: "", successCriteria: "" });
  const [adding, setAdding] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/projects/${id}/goals`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load goals");
        return r.json();
      })
      .then((data: GoalRow[]) => setGoals(data))
      .catch(() => {
        setError("加载目标失败，请刷新页面");
        toast.error("操作失败");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!addForm.title.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${id}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: addForm.title,
          successCriteria: addForm.successCriteria || undefined,
        }),
      });
      if (!res.ok) throw new Error();
      const goal: GoalRow = await res.json();
      setGoals((prev) => [...prev, goal]);
      setAdding(false);
      setAddForm({ title: "", successCriteria: "" });
      toast("已添加目标");
    } catch {
      toast.error("操作失败");
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(g: GoalRow) {
    setEditingId(g.id);
    setEditForm({
      title: g.title,
      successCriteria: g.successCriteria ?? "",
      progress: g.progress,
    });
  }

  async function handleSave(goalId: string) {
    if (!editForm.title.trim()) { toast.error("目标名称不能为空"); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/goals/${goalId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title,
          successCriteria: editForm.successCriteria,
          progress: editForm.progress,
        }),
      });
      if (!res.ok) throw new Error();
      const updated: GoalRow = await res.json();
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setEditingId(null);
      toast("已保存");
    } catch {
      toast.error("操作失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(goalId: string) {
    if (!confirm("确认删除该目标？")) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/goals/${goalId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      toast("已删除");
    } catch {
      toast.error("操作失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">目标与里程碑</h2>
          <p className="text-sm text-muted-foreground">当前项目规划（数据库）</p>
        </div>
        <Button
          size="sm"
          variant={adding ? "outline" : "default"}
          onClick={() => {
            setAdding((v) => !v);
            setAddForm({ title: "", successCriteria: "" });
          }}
        >
          {adding ? "取消" : "添加目标"}
        </Button>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="space-y-2 rounded-lg border p-4">
          <Input
            placeholder="目标标题（必填）"
            value={addForm.title}
            onChange={(e) =>
              setAddForm((f) => ({ ...f, title: e.target.value }))
            }
            required
          />
          <textarea
            className="w-full rounded-md border px-3 py-2 text-sm"
            placeholder="成功标准（可选）"
            rows={2}
            value={addForm.successCriteria}
            onChange={(e) =>
              setAddForm((f) => ({ ...f, successCriteria: e.target.value }))
            }
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={submitting}>
              确认添加
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setAdding(false)}
            >
              取消
            </Button>
          </div>
        </form>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <p className="text-sm text-muted-foreground">加载中…</p>
      ) : goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">该项目暂无目标</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) =>
            editingId === g.id ? (
              <Card key={g.id}>
                <CardHeader>
                  <CardTitle className="text-base">编辑目标</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Input
                    value={editForm.title}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, title: e.target.value }))
                    }
                    placeholder="目标标题"
                  />
                  <textarea
                    className="w-full rounded-md border px-3 py-2 text-sm"
                    rows={2}
                    value={editForm.successCriteria}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        successCriteria: e.target.value,
                      }))
                    }
                    placeholder="成功标准（可选）"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>进度</span>
                      <span>{editForm.progress}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={editForm.progress}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          progress: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleSave(g.id)} disabled={submitting}>
                      保存
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingId(null)}
                    >
                      取消
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card key={g.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <CardTitle className="text-base">{g.title}</CardTitle>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => startEdit(g)}
                    >
                      编辑
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(g.id)}
                      disabled={submitting}
                    >
                      删除
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {g.successCriteria && (
                    <p className="text-sm text-muted-foreground">
                      成功标准：{g.successCriteria}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all", progressBarColor(g.progress))}
                        style={{ width: `${g.progress}%` }}
                      />
                    </div>
                    <span className={cn("text-sm font-semibold tabular-nums", progressTextColor(g.progress))}>
                      {g.progress}%
                    </span>
                  </div>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      )}
    </div>
  );
}
