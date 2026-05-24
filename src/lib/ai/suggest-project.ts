import type { AppDatabase } from "@/lib/db/connection";
import {
  resolveDifyConfig,
  runDifyWorkflow,
  formatDifyError,
} from "@/lib/ai/dify-client";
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
    .replace(/[^\w一-龥]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "new-project";
}

function demoSuggestProject(brief: string): ProjectDraft {
  const text = brief.trim();
  let groupLabel: ProjectDraft["groupLabel"] = "工作";
  if (/学习|读书|健身|生活|个人|认证|CKA|考试/.test(text)) groupLabel = "个人";
  else if (/副业|开源|side|freelance|咨询/.test(text)) groupLabel = "副业";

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

  return {
    name,
    description: text,
    groupLabel,
    color: COLOR_BY_GROUP[groupLabel] ?? "bg-blue-500",
    obsidianFolder: `${folderPrefix}/${slugForFolder(name)}/`,
    goals: [
      {
        title: "达成项目首要成果",
        successCriteria: "关键交付物完成并经自检",
        progress: 0,
      },
    ],
    starterTasks: [
      { title: "梳理项目范围与成功标准", status: "todo", priority: "high" },
      { title: "列出首周行动项", status: "todo", priority: "normal" },
    ],
    aiNote:
      "演示模式：根据你的描述生成的建议草稿，可在创建前修改。（在设置中配置 Dify API Key 后可获得更精细建议）",
  };
}

export async function suggestProjectDraft(
  db: AppDatabase,
  brief: string,
): Promise<ProjectDraft> {
  const trimmed = brief.trim();
  if (!trimmed) throw new Error("请描述你想创建的项目");

  const dify = await resolveDifyConfig(db);
  if (!dify?.keySuggest) {
    return demoSuggestProject(trimmed);
  }

  try {
    const raw = await runDifyWorkflow(dify.baseUrl, dify.keySuggest, {
      brief: trimmed,
    });
    return projectDraftSchema.parse(raw);
  } catch (error) {
    throw new Error(formatDifyError(error), { cause: error });
  }
}
