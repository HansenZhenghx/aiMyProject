"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ProposalItem } from "@/lib/ai/schemas/proposal-items";
import { proposalItemTitle } from "@/lib/ai/schemas/proposal-items";
import { resolveProjectId } from "@/lib/constants/legacy-projects";

type Message = { role: "user" | "assistant"; content: string };

export function ProjectAiPanel({ projectId }: { projectId: string }) {
  const router = useRouter();
  const resolvedProjectId = resolveProjectId(projectId);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pendingProposals, setPendingProposals] = useState<ProposalItem[]>(
    [],
  );

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: resolvedProjectId, message: text }),
      });
      const data = (await res.json()) as {
        reply?: string;
        proposals?: ProposalItem[];
        error?: string;
      };

      if (!res.ok) {
        const errMsg = data.error ?? "对话失败";
        toast.error("AI 对话失败，请查看助手面板说明");
        setMessages((m) => [
          ...m,
          { role: "assistant", content: `⚠️ ${errMsg}` },
        ]);
        return;
      }

      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.reply ?? "" },
      ]);
      setPendingProposals(data.proposals ?? []);
    } finally {
      setLoading(false);
    }
  };

  const submitToInbox = async () => {
    if (pendingProposals.length === 0) return;

    const res = await fetch("/api/proposals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: resolvedProjectId,
        sourceLabel: "AI 对话",
        items: pendingProposals,
      }),
    });

    if (!res.ok) {
      toast.error("提交提案失败");
      return;
    }

    toast.success("已提交到提案收件箱");
    setPendingProposals([]);
    router.push("/inbox");
  };

  return (
    <Card className="flex h-[min(640px,calc(100vh-8rem))] w-80 shrink-0 flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">AI 助手</CardTitle>
        <p className="text-xs text-muted-foreground">
          变更以提案形式进入收件箱，不会直接改库
        </p>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-md border p-2 text-sm">
          {messages.length === 0 && (
            <p className="text-muted-foreground">
              试试：「创建任务：完成周报」
            </p>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-4 rounded bg-primary/10 p-2"
                  : "mr-4 rounded bg-muted p-2"
              }
            >
              {m.content}
            </div>
          ))}
        </div>

        {pendingProposals.length > 0 && (
          <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-2 text-xs">
            <p className="font-medium">待提交提案 ({pendingProposals.length})</p>
            <ul className="list-inside list-disc space-y-0.5">
              {pendingProposals.map((p, i) => (
                <li key={i}>{proposalItemTitle(p)}</li>
              ))}
            </ul>
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={submitToInbox}
            >
              提交到收件箱
            </Button>
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入指令…"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void send();
              }
            }}
            disabled={loading}
          />
          <Button type="button" onClick={send} disabled={loading}>
            {loading ? "…" : "发送"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
