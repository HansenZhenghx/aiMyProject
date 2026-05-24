"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProjectDraft } from "@/lib/ai/schemas/project-draft";

const GROUP_OPTIONS = ["工作", "个人", "副业"] as const;

const COLOR_OPTIONS = [
  { value: "bg-blue-500", label: "蓝色" },
  { value: "bg-violet-500", label: "紫色" },
  { value: "bg-emerald-500", label: "绿色" },
  { value: "bg-amber-500", label: "琥珀" },
  { value: "bg-rose-500", label: "玫红" },
  { value: "bg-cyan-500", label: "青色" },
];

type FormState = {
  name: string;
  description: string;
  groupLabel: (typeof GROUP_OPTIONS)[number];
  color: string;
  obsidianFolder: string;
  goals: NonNullable<ProjectDraft["goals"]>;
  starterTasks: NonNullable<ProjectDraft["starterTasks"]>;
};

const emptyForm = (): FormState => ({
  name: "",
  description: "",
  groupLabel: "工作",
  color: "bg-blue-500",
  obsidianFolder: "",
  goals: [],
  starterTasks: [],
});

function draftToForm(draft: ProjectDraft): FormState {
  return {
    name: draft.name,
    description: draft.description ?? "",
    groupLabel: draft.groupLabel,
    color: draft.color,
    obsidianFolder: draft.obsidianFolder ?? "",
    goals: draft.goals ?? [],
    starterTasks: draft.starterTasks ?? [],
  };
}

function ProjectFields({
  form,
  setForm,
  aiNote,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  aiNote?: string | null;
}) {
  return (
    <div className="space-y-3">
      {aiNote && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
          {aiNote}
        </p>
      )}
      <div className="space-y-1">
        <Label htmlFor="pname">项目名称</Label>
        <Input
          id="pname"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="例如：Q3 官网改版"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="pdesc">项目描述</Label>
        <textarea
          id="pdesc"
          className="min-h-20 w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={form.description}
          onChange={(e) =>
            setForm((f) => ({ ...f, description: e.target.value }))
          }
          placeholder="背景、范围、协作方…"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>分组</Label>
          <Select
            value={form.groupLabel}
            onValueChange={(v) =>
              v &&
              setForm((f) => ({
                ...f,
                groupLabel: v as FormState["groupLabel"],
              }))
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GROUP_OPTIONS.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>标识色</Label>
          <Select
            value={form.color}
            onValueChange={(v) => v && setForm((f) => ({ ...f, color: v }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COLOR_OPTIONS.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  <span className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${c.value}`} />
                    {c.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="pfolder">Obsidian 子目录（可选）</Label>
        <Input
          id="pfolder"
          value={form.obsidianFolder}
          onChange={(e) =>
            setForm((f) => ({ ...f, obsidianFolder: e.target.value }))
          }
          placeholder="Projects/我的项目/"
        />
      </div>
      {(form.goals.length > 0 || form.starterTasks.length > 0) && (
        <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-2">
          {form.goals.length > 0 && (
            <div>
              <p className="font-medium text-foreground">将创建 {form.goals.length} 个目标</p>
              <ul className="mt-1 list-inside list-disc text-muted-foreground">
                {form.goals.map((g, i) => (
                  <li key={i}>{g.title}</li>
                ))}
              </ul>
            </div>
          )}
          {form.starterTasks.length > 0 && (
            <div>
              <p className="font-medium text-foreground">
                将创建 {form.starterTasks.length} 个初始任务
              </p>
              <ul className="mt-1 list-inside list-disc text-muted-foreground">
                {form.starterTasks.map((t, i) => (
                  <li key={i}>{t.title}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function CreateProjectPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("manual");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [aiBrief, setAiBrief] = useState("");
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [includeExtras, setIncludeExtras] = useState(true);
  const [suggesting, setSuggesting] = useState(false);
  const [creating, setCreating] = useState(false);

  const reset = () => {
    setForm(emptyForm());
    setAiBrief("");
    setAiNote(null);
    setIncludeExtras(true);
    setTab("manual");
  };

  const applyDraft = (draft: ProjectDraft) => {
    setForm(draftToForm(draft));
    setAiNote(draft.aiNote ?? null);
    setIncludeExtras(
      Boolean(draft.goals?.length || draft.starterTasks?.length),
    );
  };

  const suggest = async () => {
    if (!aiBrief.trim()) {
      toast.error("请先描述你想做的项目");
      return;
    }
    setSuggesting(true);
    try {
      const res = await fetch("/api/projects/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: aiBrief.trim() }),
      });
      const data = (await res.json()) as {
        draft?: ProjectDraft;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "AI 生成失败");
        return;
      }
      if (data.draft) {
        applyDraft(data.draft);
        toast.success("已生成项目草稿，请确认后创建");
      }
    } finally {
      setSuggesting(false);
    }
  };

  const create = async () => {
    if (!form.name.trim()) {
      toast.error("请填写项目名称");
      return;
    }
    setCreating(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        groupLabel: form.groupLabel,
        color: form.color,
        obsidianFolder: form.obsidianFolder.trim() || undefined,
        goals: includeExtras && form.goals.length ? form.goals : undefined,
        starterTasks:
          includeExtras && form.starterTasks.length
            ? form.starterTasks
            : undefined,
      };
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        project?: { id: string; name: string };
        goalsCreated?: number;
        tasksCreated?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "创建失败");
        return;
      }
      const extra =
        (data.goalsCreated ?? 0) + (data.tasksCreated ?? 0) > 0
          ? `，已添加 ${data.goalsCreated ?? 0} 个目标、${data.tasksCreated ?? 0} 个任务`
          : "";
      toast.success(`项目「${data.project?.name}」已创建${extra}`);
      setOpen(false);
      reset();
      if (!data.project?.id) {
        toast.error("创建成功但未返回项目 ID");
        return;
      }
      router.push(`/projects/${data.project.id}/board`);
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        新建项目
      </Button>
    );
  }

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">新建项目</CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setOpen(false);
              reset();
            }}
          >
            取消
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="manual">手动填写</TabsTrigger>
            <TabsTrigger value="ai">AI 辅助</TabsTrigger>
          </TabsList>
          <TabsContent value="manual" className="mt-4 space-y-4">
            <ProjectFields form={form} setForm={setForm} aiNote={aiNote} />
          </TabsContent>
          <TabsContent value="ai" className="mt-4 space-y-4">
            <div className="space-y-1">
              <Label htmlFor="brief">用一句话描述项目</Label>
              <textarea
                id="brief"
                className="min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={aiBrief}
                onChange={(e) => setAiBrief(e.target.value)}
                placeholder="例如：接下来两个月交付客户 B 的官网改版，需要与设计每周对齐，月底上线。"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              disabled={suggesting}
              onClick={suggest}
            >
              {suggesting ? "生成中…" : "AI 生成草稿"}
            </Button>
            {form.name && (
              <ProjectFields form={form} setForm={setForm} aiNote={aiNote} />
            )}
          </TabsContent>
        </Tabs>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t pt-4">
          {(form.goals.length > 0 || form.starterTasks.length > 0) && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={includeExtras}
                onChange={(e) => setIncludeExtras(e.target.checked)}
                className="rounded border"
              />
              同时创建 AI 建议的目标与初始任务
            </label>
          )}
          <Button type="button" onClick={create} disabled={creating}>
            {creating ? "创建中…" : "创建项目"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
