import { z } from "zod";
import type { AppDatabase } from "@/lib/db/connection";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  formatDifyError,
} from "@/lib/ai/dify-client";
import {
  proposalItemSchema,
  type ProposalItem,
} from "./schemas/proposal-items";
import {
  meetingExtractionSchema,
  type MeetingExtraction,
} from "./schemas/meeting-extraction";
import { buildProjectContext } from "./context-builder";

const chatResponseSchema = z.object({
  reply: z.string(),
  proposals: z.array(proposalItemSchema).optional(),
});

export type ChatResult = z.infer<typeof chatResponseSchema>;

function demoChatResponse(userMessage: string): ChatResult {
  const taskMatch = userMessage.match(
    /(?:创建|添加|新建)(?:任务)?[：:]\s*(.+)/,
  );
  if (taskMatch?.[1]) {
    const title = taskMatch[1].trim();
    const proposals: ProposalItem[] = [
      {
        type: "new_task",
        confidence: 0.85,
        draft: { title, priority: "normal" },
      },
    ];
    return {
      reply: `已为你生成 1 条任务提案「${title}」。请点击「提交到收件箱」审核后落库。（演示模式：请在设置中配置 Dify API Key）`,
      proposals,
    };
  }
  return {
    reply:
      "我是项目管理助手。你可以说：「创建任务：完成周报」我会生成提案供你审核。\n\n（演示模式：请在「设置」中填写 Dify Workflow API Key 并保存）",
  };
}

export async function runProjectChat(
  db: AppDatabase,
  projectId: string,
  userMessage: string,
): Promise<ChatResult> {
  const dify = await resolveDifyConfig(db);
  if (!dify?.keyChat) {
    return demoChatResponse(userMessage);
  }

  const context = await buildProjectContext(db, projectId);

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keyChat, {
      context,
      message: userMessage,
    });
    return chatResponseSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}

function demoExtractMeeting(text: string): MeetingExtraction {
  const items: MeetingExtraction["items"] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    const bullet = line.match(/^[-*•]\s+(.+)/);
    const numbered = line.match(/^\d+[.)]\s+(.+)/);
    const title = bullet?.[1] ?? numbered?.[1];
    if (title) {
      items.push({
        item: {
          type: "new_task",
          confidence: 0.75,
          draft: { title, priority: "normal" },
        },
        sourceSpans: [{ page: 1, excerpt: line.slice(0, 120) }],
      });
    }
  }

  if (items.length === 0 && text.length > 30) {
    items.push({
      item: {
        type: "knowledge",
        confidence: 0.65,
        title: "会议纪要要点",
        content: text.slice(0, 800),
        tags: ["meeting"],
      },
      sourceSpans: [{ page: 1, excerpt: text.slice(0, 120) }],
    });
  }

  if (items.length === 0) {
    items.push({
      item: {
        type: "new_task",
        confidence: 0.5,
        draft: { title: "跟进会议行动项", priority: "normal" },
      },
      sourceSpans: [{ page: 1, excerpt: "（未能解析正文，默认行动项）" }],
    });
  }

  return { items };
}

export async function extractMeeting(
  db: AppDatabase,
  projectId: string,
  documentText: string,
): Promise<MeetingExtraction> {
  const dify = await resolveDifyConfig(db);
  if (!dify?.keyMeeting) {
    return demoExtractMeeting(documentText);
  }

  const context = await buildProjectContext(db, projectId);

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keyMeeting, {
      context,
      content: documentText.slice(0, 12000),
      document: documentText.slice(0, 12000),
    });
    return meetingExtractionSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}

export async function analyzeNotes(
  db: AppDatabase,
  projectId: string,
  noteContents: Array<{ noteId: string; title: string; text: string }>, // noteId reserved for future per-note result mapping
): Promise<{ batchId: string; itemCount: number } | null> {
  const dify = await resolveDifyConfig(db);
  if (!dify?.keyKnowledge) {
    return null; // 未配置 key，静默跳过
  }

  const context = await buildProjectContext(db, projectId);
  const combined = noteContents
    .map((n) => `## ${n.title}\n\n${n.text}`)
    .join("\n\n---\n\n")
    .slice(0, 16000);

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keyKnowledge, {
      context,
      content: combined,
    });

    // Parse with fallback for empty/invalid responses
    const result = meetingExtractionSchema.safeParse(raw);
    if (!result.success || result.data.items.length === 0) {
      return { batchId: "", itemCount: 0 };
    }
    const parsed = result.data;

    // Import here to avoid circular dep
    const { ProposalService } = await import("@/lib/domain/proposal-service");
    const batch = await new ProposalService(db).createBatch({
      projectId,
      items: parsed.items.map((e) => e.item),
      sourceLabel: "AI 整理笔记",
    });
    return { batchId: batch.id, itemCount: parsed.items.length };
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}
