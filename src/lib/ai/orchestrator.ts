import { generateObject } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";
import type { AppDatabase } from "@/lib/db/connection";
import { proposalItemSchema, type ProposalItem } from "./schemas/proposal-items";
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
      reply: `已为你生成 1 条任务提案「${title}」。请点击「提交到收件箱」审核后落库。（演示模式：未配置 OPENAI_API_KEY）`,
      proposals,
    };
  }

  return {
    reply:
      "我是项目管理助手。你可以说：「创建任务：完成周报」我会生成提案供你审核。\n\n（演示模式：配置 OPENAI_API_KEY 后可使用完整 AI 能力）",
  };
}

export async function runProjectChat(
  db: AppDatabase,
  projectId: string,
  userMessage: string,
): Promise<ChatResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    return demoChatResponse(userMessage);
  }

  const context = await buildProjectContext(db, projectId);
  const baseURL = process.env.LLM_BASE_URL;
  const openai = createOpenAI({
    apiKey,
    baseURL: baseURL || undefined,
  });

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: chatResponseSchema,
    system: `你是个人项目管理 AI 助手。根据项目上下文回答用户，并在用户明确要求创建/修改任务、目标或记录知识时，在 proposals 数组中输出结构化提案。
禁止直接假装已写入数据库；变更必须通过 proposals 由用户审核。
禁止编造不存在的 task id 或 goal id。
当前项目上下文：
${context}`,
    prompt: userMessage,
  });

  return object;
}

function demoExtractMeeting(text: string): MeetingExtraction {
  const items: MeetingExtraction["items"] = [];
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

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
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    return demoExtractMeeting(documentText);
  }

  const context = await buildProjectContext(db, projectId);
  const baseURL = process.env.LLM_BASE_URL;
  const openai = createOpenAI({
    apiKey,
    baseURL: baseURL || undefined,
  });

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: meetingExtractionSchema,
    system: `你是会议纪要结构化抽取助手。仅根据提供的纪要正文抽取，禁止臆造。
输出 proposals 兼容的 item 字段。每条尽量附带 sourceSpans 引用原文片段。
当前项目上下文：
${context}`,
    prompt: `请从以下会议纪要正文抽取任务、目标调整、知识库条目等：\n\n${documentText.slice(0, 12000)}`,
  });

  return object;
}
