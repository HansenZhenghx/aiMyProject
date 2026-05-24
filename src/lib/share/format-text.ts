import type { SharePayload } from "@/lib/share/types";

export function formatShareText(payload: SharePayload): string {
  const lines: string[] = [`【${payload.title}】`, payload.summary, ""];

  for (const section of payload.sections) {
    lines.push(section.heading, section.body, "");
  }

  if (payload.links?.length) {
    lines.push("链接：");
    for (const link of payload.links) {
      lines.push(`· ${link.label}: ${link.url}`);
    }
    lines.push("");
  }

  const date = new Date(payload.generatedAt).toLocaleString("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  lines.push(`---\n由 AI 项目管理系统生成 · ${date}`);

  return lines.join("\n").trim();
}
