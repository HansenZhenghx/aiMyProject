"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type NoteRow = {
  id: string;
  projectId: string;
  title: string;
  syncMode: string;
  authority: string;
  obsidianRelativePath: string | null;
  pmUpdated: string | null;
  createdAt: string;
};

type NoteConflict = {
  noteId: string;
  title: string;
  relativePath: string;
  dbBodyPreview: string;
  fileBodyPreview: string;
  dbPmUpdated: string | null;
  filePmUpdated: string;
};

export function ProjectNotesClient({
  projectId,
  projectName,
  obsidianFolder,
  vaultPath,
}: {
  projectId: string;
  projectName: string;
  obsidianFolder: string | null;
  vaultPath: string | null;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [conflicts, setConflicts] = useState<NoteConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);
  const [activeConflict, setActiveConflict] = useState<NoteConflict | null>(
    null,
  );
  const [resolving, setResolving] = useState(false);

  const loadNotes = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/notes`);
    if (!res.ok) throw new Error("加载笔记失败");
    const data = (await res.json()) as NoteRow[];
    setNotes(data);
  }, [projectId]);

  useEffect(() => {
    void (async () => {
      try {
        await loadNotes();
      } catch {
        toast.error("无法加载笔记列表");
      } finally {
        setLoading(false);
      }
    })();
  }, [loadNotes]);

  const syncFromVault = async () => {
    setSyncing(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/notes/sync`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        imported?: number;
        updated?: number;
        scanned?: number;
        conflicts?: NoteConflict[];
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "同步失败");
        return;
      }
      toast.success(
        `已扫描 ${data.scanned ?? 0} 个文件，导入 ${data.imported ?? 0}，更新 ${data.updated ?? 0}`,
      );
      setConflicts(data.conflicts ?? []);
      await loadNotes();
      router.refresh();
    } finally {
      setSyncing(false);
    }
  };

  const createNote = async () => {
    if (!title.trim() || !content.trim()) {
      toast.error("请填写标题与正文");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), content }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "创建失败");
        return;
      }
      toast.success("笔记已写入 Vault");
      setCreateOpen(false);
      setTitle("");
      setContent("");
      await loadNotes();
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  const resolveConflict = async (resolution: "keep_file" | "keep_system") => {
    if (!activeConflict) return;
    setResolving(true);
    try {
      const res = await fetch(
        `/api/notes/${activeConflict.noteId}/resolve-conflict`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resolution }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "解决冲突失败");
        return;
      }
      toast.success(
        resolution === "keep_file" ? "已采用 Obsidian 文件版本" : "已写回 Vault",
      );
      setConflicts((prev) =>
        prev.filter((c) => c.noteId !== activeConflict.noteId),
      );
      setActiveConflict(null);
      await loadNotes();
    } finally {
      setResolving(false);
    }
  };

  const vaultDisplay = vaultPath?.trim() || "（未配置，请前往设置）";
  const folderDisplay = obsidianFolder ?? "（项目未配置 obsidianFolder）";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">笔记</h2>
          <p className="text-sm text-muted-foreground">
            与 Obsidian Vault 双向 linked 同步
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={syncFromVault}
            disabled={syncing || !vaultPath || !obsidianFolder}
          >
            {syncing ? "同步中…" : "从 Vault 同步"}
          </Button>
          <Button type="button" onClick={() => setCreateOpen((v) => !v)}>
            {createOpen ? "收起" : "新建 linked 笔记"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Obsidian 映射 · {projectName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Vault：</span>
            <code className="rounded bg-muted px-1 break-all">{vaultDisplay}</code>
          </p>
          <p>
            <span className="text-muted-foreground">项目文件夹：</span>
            <code className="rounded bg-muted px-1">{folderDisplay}</code>
          </p>
          <div className="flex gap-2 pt-2">
            <Badge>linked</Badge>
            <Badge variant="outline">obsidian_authoritative</Badge>
          </div>
        </CardContent>
      </Card>

      {conflicts.length > 0 && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardHeader>
            <CardTitle className="text-base text-amber-900 dark:text-amber-100">
              检测到 {conflicts.length} 处冲突
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {conflicts.map((c) => (
              <div
                key={c.noteId}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>{c.title}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveConflict(c)}
                >
                  查看并解决
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {createOpen && (
        <div className="space-y-3 rounded-lg border p-4">
          <div className="space-y-1">
            <Label htmlFor="ntitle">标题</Label>
            <Input
              id="ntitle"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="需求备忘"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="nbody">正文（Markdown）</Label>
            <textarea
              id="nbody"
              className="min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="# 标题\n\n内容…"
            />
          </div>
          <Button type="button" onClick={createNote} disabled={creating}>
            {creating ? "创建中…" : "创建并写入 Vault"}
          </Button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">加载中…</p>
      ) : notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无笔记。配置 Vault 后点击「从 Vault 同步」，或新建 linked 笔记。
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>标题</TableHead>
              <TableHead>路径</TableHead>
              <TableHead>权威</TableHead>
              <TableHead>pm_updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {notes.map((n) => (
              <TableRow key={n.id}>
                <TableCell className="font-medium">{n.title}</TableCell>
                <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                  {n.obsidianRelativePath ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{n.authority}</Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {n.pmUpdated ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {activeConflict && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="max-h-[90vh] w-full max-w-3xl overflow-auto">
            <CardHeader>
              <CardTitle className="text-base">
                冲突：{activeConflict.title}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {activeConflict.relativePath} · DB {activeConflict.dbPmUpdated}{" "}
                vs 文件 {activeConflict.filePmUpdated}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    系统记录（DB）
                  </p>
                  <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                    {activeConflict.dbBodyPreview || "（空）"}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    Obsidian 文件
                  </p>
                  <pre className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap">
                    {activeConflict.fileBodyPreview || "（空）"}
                  </pre>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setActiveConflict(null)}
                  disabled={resolving}
                >
                  取消
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => resolveConflict("keep_file")}
                  disabled={resolving}
                >
                  保留 Obsidian 文件
                </Button>
                <Button
                  type="button"
                  onClick={() => resolveConflict("keep_system")}
                  disabled={resolving}
                >
                  用系统版本覆盖文件
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
