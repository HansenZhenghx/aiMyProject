import { generateObject } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import {
  projectDraftSchema,
  type ProjectDraft,
} from "@/lib/ai/schemas/project-draft";

const COLOR_BY_GROUP: Record<string, string> = {
  工作: "bg-blue-500",
  个人: "bg-emerald-500",
  副业: "bg-violet-500",
};

function slugForFolder(name: string): string {
  const slug = name
    .trim()
    .slice(0, 32)
    .replace(/[^\w\u4e00-\u9fa5]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "new-project";
}

function demoSuggestProject(brief: string): ProjectDraft {
  const text = brief.trim();
  let groupLabel: ProjectDraft["groupLabel"] = "工作";
  if (/学习|读书|健身|生活|个人|认证|CKA|考试/.test(text)) {
    groupLabel = "个人";
  } else if (/副业|开源|side|freelance|咨询/.test(text)) {
    groupLabel = "副业";
  }

  const firstLine = text.split(/[\n。！？]/)[0]?.trim() ?? "";
  const name =
    firstLine.length > 0 && firstLine.length <= 40
      ? firstLine
      : text.slice(0, 24) || "新项目";

  const folderPrefix =
    groupLabel === "个人"
      ? "Learning"
      : groupLabel === "副业"
        ? "SideProjects"
        : "Projects";

  const goals: ProjectDraft["goals"] = [
    {
      title: "达成项目首要成果",
      successCriteria: "关键交付物完成并经自检",
      progress: 0,
    },
  ];

  const starterTasks: ProjectDraft["starterTasks"] = [
    { title: "梳理项目范围与成功标准", status: "todo", priority: "high" },
    { title: "列出首周行动项", status: "todo", priority: "normal" },
  ];

  if (/网站|产品|交付/.test(text)) {
    starterTasks.push({
      title: "与相关方对齐里程碑",
      status: "todo",
      priority: "normal",
    });
  }

  return {
    name,
    description: text,
    groupLabel,
    color: COLOR_BY_GROUP[groupLabel] ?? "bg-blue-500",
    obsidianFolder: `${folderPrefix}/${slugForFolder(name)}/`,
    goals,
    starterTasks,
    aiNote:
      "演示模式：根据你的描述生成的建议草稿，可在创建前修改。（配置 OPENAI_API_KEY 后可获得更精细建议）",
  };
}

export async function suggestProjectDraft(brief: string): Promise<ProjectDraft> {
  const trimmed = brief.trim();
  if (!trimmed) {
    throw new Error("请描述你想创建的项目");
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    return demoSuggestProject(trimmed);
  }

  const baseURL = process.env.LLM_BASE_URL;
  const openai = createOpenAI({
    apiKey,
    baseURL: baseURL || undefined,
  });

  const { object } = await generateObject({
    model: openai("gpt-4o-mini"),
    schema: projectDraftSchema,
    system: `你是个人项目管理助手，帮助用户从零规划一个新项目。
根据用户的一句话或短段描述，输出合理的项目草稿字段。
groupLabel 只能是：工作、个人、副业。
color 从以下选一个：bg-blue-500, bg-violet-500, bg-emerald-500, bg-amber-500, bg-rose-500, bg-cyan-500。
obsidianFolder 应为 vault 内相对路径，以 / 结尾，例如 Projects/客户名/ 或 Learning/主题/。
goals 最多 3 条，starterTasks 最多 5 条，应具体可执行。
不要输出 markdown，只输出结构化字段。`,
    prompt: `用户想创建的项目描述：\n\n${trimmed}`,
  });

  return object;
}
