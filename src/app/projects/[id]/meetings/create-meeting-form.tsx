"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CreateMeetingForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [heldAt, setHeldAt] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!title.trim()) {
      toast.error("请输入会议标题");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: title.trim(),
          heldAt: heldAt || undefined,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "创建失败");
        return;
      }
      toast.success("会议已创建");
      setOpen(false);
      setTitle("");
      setHeldAt("");
      router.push(`/projects/${projectId}/meetings/${data.id}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        新建会议
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg border p-3">
      <div className="space-y-1">
        <Label htmlFor="mtitle">标题</Label>
        <Input
          id="mtitle"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="5/24 需求对齐会"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="mdate">日期</Label>
        <Input
          id="mdate"
          type="date"
          value={heldAt}
          onChange={(e) => setHeldAt(e.target.value)}
        />
      </div>
      <Button type="button" onClick={submit} disabled={loading}>
        {loading ? "创建中…" : "创建"}
      </Button>
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
        取消
      </Button>
    </div>
  );
}
