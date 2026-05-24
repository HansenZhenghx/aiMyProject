import { proposalItemTitle } from "@/lib/ai/schemas/proposal-items";
import type { ProposalItem } from "@/lib/ai/schemas/proposal-items";
import type { ShareBuildInput, SharePayload, ShareTemplateId } from "@/lib/share/types";

export type ShareTemplateContext = {
  project: { id: string; name: string; description?: string | null };
  goals: { title: string; progress: number; status: string }[];
  tasks: {
    id: string;
    title: string;
    status: string;
    assignee: string | null;
    dueDate: string | null;
    priority: string;
  }[];
  meetings: {
    id: string;
    title: string;
    heldAt: string | null;
    extractionStatus: string;
  }[];
  proposals: {
    id: string;
    sourceLabel: string | null;
    status: string;
    appliedAt: Date | null;
    items: ProposalItem[];
    appliedIndexes: number[];
  }[];
  activityLines: string[];
};

const TEMPLATE_LABELS: Record<ShareTemplateId, string> = {
  weekly_digest: "项目周报",
  meeting_summary: "会议纪要精华",
  task_list: "任务清单",
  changes_applied: "提案应用摘要",
};

const STATUS_LABEL: Record<string, string> = {
  backlog: "待办池",
  todo: "待办",
  in_progress: "进行中",
  review: "评审",
  done: "已完成",
};

function formatTaskLine(t: ShareTemplateContext["tasks"][number]) {
  const parts = [`· ${t.title}`];
  if (t.assignee) parts.push(`（${t.assignee}）`);
  if (t.dueDate) parts.push(`截止 ${t.dueDate}`);
  parts.push(`[${STATUS_LABEL[t.status] ?? t.status}]`);
  return parts.join(" ");
}

export function buildSharePayload(
  input: ShareBuildInput,
  ctx: ShareTemplateContext,
): SharePayload {
  const generatedAt = new Date().toISOString();
  const base = {
    generatedAt,
    projectId: ctx.project.id,
    templateId: input.templateId,
  };

  switch (input.templateId) {
    case "weekly_digest":
      return buildWeeklyDigest(base, ctx);
    case "meeting_summary":
      return buildMeetingSummary(base, ctx, input.meetingId);
    case "task_list":
      return buildTaskList(base, ctx, input.taskIds);
    case "changes_applied":
      return buildChangesApplied(base, ctx, input.proposalId);
    default:
      throw new Error(`Unknown template: ${input.templateId}`);
  }
}

function buildWeeklyDigest(
  base: Pick<SharePayload, "generatedAt" | "projectId" | "templateId">,
  ctx: ShareTemplateContext,
): SharePayload {
  const openTasks = ctx.tasks.filter((t) => t.status !== "done");
  const doneCount = ctx.tasks.filter((t) => t.status === "done").length;
  const avgProgress =
    ctx.goals.length > 0
      ? Math.round(
          ctx.goals.reduce((s, g) => s + g.progress, 0) / ctx.goals.length,
        )
      : 0;

  const goalLines =
    ctx.goals.length > 0
      ? ctx.goals.map((g) => `· ${g.title}：${g.progress}%`).join("\n")
      : "（暂无目标）";

  const todoLines =
    openTasks.length > 0
      ? openTasks.slice(0, 8).map(formatTaskLine).join("\n")
      : "（暂无未完成事项）";

  const meetingLines =
    ctx.meetings.length > 0
      ? ctx.meetings
          .slice(0, 3)
          .map((m) => `· ${m.title}${m.heldAt ? `（${m.heldAt}）` : ""}`)
          .join("\n")
      : "（近期无会议记录）";

  return {
    ...base,
    title: `${ctx.project.name} · ${TEMPLATE_LABELS.weekly_digest}`,
    summary: `本周进展：已完成 ${doneCount} 项任务；目标平均进度 ${avgProgress}%。`,
    sections: [
      { heading: "目标进度", body: goalLines },
      { heading: "待办聚焦", body: todoLines },
      { heading: "近期会议", body: meetingLines },
    ],
  };
}

function buildMeetingSummary(
  base: Pick<SharePayload, "generatedAt" | "projectId" | "templateId">,
  ctx: ShareTemplateContext,
  meetingId?: string,
): SharePayload {
  const meeting =
    (meetingId ? ctx.meetings.find((m) => m.id === meetingId) : null) ??
    ctx.meetings[0];

  if (!meeting) {
    return {
      ...base,
      title: `${ctx.project.name} · ${TEMPLATE_LABELS.meeting_summary}`,
      summary: "暂无会议记录，请先创建会议并上传纪要。",
      sections: [],
    };
  }

  const related = ctx.proposals.filter((p) => p.sourceLabel?.includes(meeting.title));
  const itemLines =
    related.length > 0
      ? related
          .flatMap((p) =>
            p.items.slice(0, 6).map((item, i) => {
              const applied = p.appliedIndexes.includes(i) ? "✓" : "○";
              return `${applied} ${proposalItemTitle(item)}`;
            }),
          )
          .join("\n")
      : "（暂无 AI 抽取提案，可在会议详情页执行抽取）";

  return {
    ...base,
    title: `${meeting.title} · 会议精华`,
    summary: `${ctx.project.name} 会议纪要摘要${meeting.heldAt ? `（${meeting.heldAt}）` : ""}。`,
    sections: [{ heading: "AI 拆解要点", body: itemLines }],
  };
}

function buildTaskList(
  base: Pick<SharePayload, "generatedAt" | "projectId" | "templateId">,
  ctx: ShareTemplateContext,
  taskIds?: string[],
): SharePayload {
  let selected = ctx.tasks.filter((t) => t.status !== "done");
  if (taskIds?.length) {
    const idSet = new Set(taskIds);
    selected = ctx.tasks.filter((t) => idSet.has(t.id));
  }
  selected = selected.sort((a, b) => {
    const priorityOrder = { urgent: 0, high: 1, normal: 2, low: 3 };
    return (
      (priorityOrder[a.priority as keyof typeof priorityOrder] ?? 2) -
      (priorityOrder[b.priority as keyof typeof priorityOrder] ?? 2)
    );
  });

  const body =
    selected.length > 0
      ? selected.map(formatTaskLine).join("\n")
      : "（无待分享任务）";

  return {
    ...base,
    title: `${ctx.project.name} · ${TEMPLATE_LABELS.task_list}`,
    summary: `共 ${selected.length} 项待办/进行中任务。`,
    sections: [{ heading: "任务清单", body }],
  };
}

function buildChangesApplied(
  base: Pick<SharePayload, "generatedAt" | "projectId" | "templateId">,
  ctx: ShareTemplateContext,
  proposalId?: string,
): SharePayload {
  const proposals = proposalId
    ? ctx.proposals.filter((p) => p.id === proposalId)
    : ctx.proposals.filter(
        (p) => p.status === "applied" || p.status === "partial",
      );

  const lines: string[] = [];
  for (const p of proposals.slice(0, 3)) {
    const label = p.sourceLabel ?? "提案批次";
    lines.push(`【${label}】`);
    for (const idx of p.appliedIndexes) {
      const item = p.items[idx];
      if (item) lines.push(`· ${proposalItemTitle(item)}`);
    }
    lines.push("");
  }

  if (ctx.activityLines.length > 0) {
    lines.push("近期操作：", ...ctx.activityLines.map((l) => `· ${l}`));
  }

  const body =
    lines.length > 0 ? lines.join("\n").trim() : "（近期无已应用提案记录）";

  return {
    ...base,
    title: `${ctx.project.name} · ${TEMPLATE_LABELS.changes_applied}`,
    summary: "以下为近期审核并应用到项目的变更摘要。",
    sections: [{ heading: "已应用变更", body }],
  };
}

export { TEMPLATE_LABELS };
