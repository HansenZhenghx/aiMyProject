import { desc, eq } from "drizzle-orm";
import type { AppDatabase } from "@/lib/db/connection";
import * as schema from "@/lib/db/schema";
import { ProjectService } from "@/lib/domain/project-service";
import { TaskService } from "@/lib/domain/task-service";
import { GoalService } from "@/lib/domain/goal-service";
import { MeetingService } from "@/lib/domain/meeting-service";
import { ProposalService } from "@/lib/domain/proposal-service";
import { SettingsService } from "@/lib/domain/settings-service";
import { sendFeishuMessage } from "@/lib/adapters/feishu-adapter";
import { formatShareText } from "@/lib/share/format-text";
import {
  buildSharePayload,
  type ShareTemplateContext,
} from "@/lib/share/templates";
import type {
  ShareBuildInput,
  ShareChannel,
  SharePayload,
} from "@/lib/share/types";
import { newId } from "@/lib/utils/id";

const ACTIVITY_ACTION_LABEL: Record<string, string> = {
  proposal_applied_new_task: "新建任务",
  proposal_applied_follow_up: "跟进任务",
  proposal_applied_update_task: "更新任务",
  proposal_applied_goal_adjustment: "调整目标",
  proposal_applied_knowledge: "知识条目",
  proposal_applied_decision: "决策记录",
  proposal_applied_risk: "风险记录",
};

export class ShareService {
  constructor(private db: AppDatabase) {}

  async build(input: ShareBuildInput): Promise<{
    payload: SharePayload;
    text: string;
  }> {
    const ctx = await this.loadContext(input.projectId);
    const payload = buildSharePayload(input, ctx);
    const text = formatShareText(payload);
    return { payload, text };
  }

  async share(
    input: ShareBuildInput & { channel: ShareChannel },
  ): Promise<{
    payload: SharePayload;
    text: string;
    logId: string;
    feishuSent: boolean;
  }> {
    const { payload, text } = await this.build(input);
    let deliveryStatus = "generated";
    let errorMessage: string | null = null;
    let feishuSent = false;

    if (input.channel === "feishu") {
      const webhook = await new SettingsService(this.db).getFeishuWebhook();
      if (!webhook?.trim()) {
        throw new Error("请先在设置中配置飞书 Webhook URL");
      }
      try {
        await sendFeishuMessage(webhook.trim(), {
          title: payload.title,
          summary: payload.summary,
          text,
        });
        deliveryStatus = "sent";
        feishuSent = true;
      } catch (e) {
        deliveryStatus = "failed";
        errorMessage = e instanceof Error ? e.message : "飞书发送失败";
        await this.logShare({
          projectId: input.projectId,
          channel: input.channel,
          templateId: input.templateId,
          payload,
          deliveryStatus,
          errorMessage,
        });
        throw e instanceof Error ? e : new Error("飞书发送失败");
      }
    }

    const logId = await this.logShare({
      projectId: input.projectId,
      channel: input.channel,
      templateId: input.templateId,
      payload,
      deliveryStatus,
      errorMessage,
    });

    return { payload, text, logId, feishuSent };
  }

  private async loadContext(projectId: string): Promise<ShareTemplateContext> {
    const project = await new ProjectService(this.db).getById(projectId);
    if (!project) throw new Error("Project not found");

    const goals = await new GoalService(this.db).listByProject(projectId);
    const tasks = await new TaskService(this.db).listByProject(projectId);
    const meetings = await new MeetingService(this.db).listByProject(projectId);
    const meetingsSorted = [...meetings].sort((a, b) => {
      const da = a.heldAt ?? "";
      const db = b.heldAt ?? "";
      return db.localeCompare(da);
    });

    const proposalService = new ProposalService(this.db);
    const proposalRows = await this.db
      .select()
      .from(schema.aiProposals)
      .where(eq(schema.aiProposals.projectId, projectId))
      .orderBy(desc(schema.aiProposals.createdAt))
      .limit(20);

    const proposals = proposalRows.map((row) => ({
      id: row.id,
      sourceLabel: row.sourceLabel,
      status: row.status,
      appliedAt: row.appliedAt,
      items: proposalService.parseItems(row),
      appliedIndexes: proposalService.getAppliedIndexes(row),
    }));

    const logs = await this.db
      .select()
      .from(schema.activityLogs)
      .where(eq(schema.activityLogs.projectId, projectId))
      .orderBy(desc(schema.activityLogs.createdAt))
      .limit(10);

    const activityLines = logs
      .filter((l) => l.action.startsWith("proposal_applied_"))
      .map((l) => ACTIVITY_ACTION_LABEL[l.action] ?? l.action);

    return {
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
      },
      goals: goals.map((g) => ({
        title: g.title,
        progress: g.progress,
        status: g.status,
      })),
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        assignee: t.assignee,
        dueDate: t.dueDate,
        priority: t.priority,
      })),
      meetings: meetingsSorted.map((m) => ({
        id: m.id,
        title: m.title,
        heldAt: m.heldAt,
        extractionStatus: m.extractionStatus,
      })),
      proposals,
      activityLines,
    };
  }

  private async logShare(input: {
    projectId: string;
    channel: ShareChannel;
    templateId: string;
    payload: SharePayload;
    deliveryStatus: string;
    errorMessage: string | null;
  }) {
    const id = newId();
    await this.db.insert(schema.shareLogs).values({
      id,
      projectId: input.projectId,
      channel: input.channel,
      templateId: input.templateId,
      payloadSnapshot: JSON.stringify(input.payload),
      deliveryStatus: input.deliveryStatus,
      errorMessage: input.errorMessage,
      createdAt: new Date(),
    });
    return id;
  }

  async listLogs(projectId: string, limit = 5) {
    return this.db
      .select()
      .from(schema.shareLogs)
      .where(eq(schema.shareLogs.projectId, projectId))
      .orderBy(desc(schema.shareLogs.createdAt))
      .limit(limit);
  }
}
