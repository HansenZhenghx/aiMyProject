// src/app/projects/[id]/knowledge/page.tsx
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDb } from "@/lib/db/client";
import { ensureDbReady } from "@/lib/db/init";
import { KnowledgeService } from "@/lib/domain/knowledge-service";
import { SettingsService } from "@/lib/domain/settings-service";
import { ObsidianBridge } from "@/lib/adapters/obsidian-bridge";
import { requireProject } from "@/lib/data/server";
import { cn } from "@/lib/utils";

const TYPE_BADGE: Record<string, string> = {
  general: "bg-blue-100 text-blue-800",
  decision: "bg-purple-100 text-purple-800",
  risk: "bg-red-100 text-red-800",
};

export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await requireProject(id);
  await ensureDbReady();

  const db = getDb();
  const entries = await new KnowledgeService(db).listByProjectWithPaths(id);

  // Try to read full content from Obsidian
  const vaultPath = await new SettingsService(db).getObsidianVaultPath();
  let obsidianEntries: Array<{ relativePath: string; title: string; body: string; frontmatter: Record<string, unknown> }> = [];

  if (vaultPath?.trim() && project.obsidianFolder) {
    try {
      const bridge = new ObsidianBridge(vaultPath.trim());
      obsidianEntries = bridge.listMarkdownInKnowledge(project.obsidianFolder);
    } catch {
      // vault not accessible, fall back to DB entries
    }
  }

  // Merge: prefer Obsidian content, fall back to DB content
  const dbMap = new Map(entries.map((e) => [e.obsidianRelativePath, e]));
  const displayed = obsidianEntries.length > 0
    ? obsidianEntries.map((f) => {
        const dbEntry = dbMap.get(f.relativePath);
        const tags = Array.isArray(f.frontmatter.tags) ? (f.frontmatter.tags as string[]) : [];
        return {
          id: String(f.frontmatter.pm_knowledge_id ?? f.relativePath),
          title: f.title,
          content: f.body.replace(/^#[^\n]*\n+/, "").slice(0, 300),
          entryType: String(f.frontmatter.pm_type ?? "general"),
          tags,
          sourceNoteId: dbEntry?.sourceNoteId ?? null,
          relativePath: f.relativePath,
        };
      })
    : entries.map((e) => ({
        id: e.id,
        title: e.title,
        content: e.content.slice(0, 300),
        entryType: e.entryType,
        tags: (() => { try { return e.tagsJson ? (JSON.parse(e.tagsJson) as string[]) : []; } catch { return []; } })(),
        sourceNoteId: e.sourceNoteId ?? null,
        relativePath: e.obsidianRelativePath ?? null,
      }));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">项目知识库</h2>
        <p className="text-sm text-muted-foreground">
          来自 Obsidian{" "}
          <code className="rounded bg-muted px-1 text-xs">
            {project.obsidianFolder ?? "(未配置)"}/knowledge/
          </code>{" "}
          · 经 AI 分析 + 收件箱审核写入
        </p>
      </div>

      {displayed.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无知识条目。在笔记页点击「AI 整理」，审核提案后条目会出现在此。
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayed.map((k) => (
            <Card key={k.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base leading-snug">{k.title}</CardTitle>
                  <Badge
                    className={cn(
                      "shrink-0 text-xs",
                      TYPE_BADGE[k.entryType] ?? "bg-gray-100 text-gray-800",
                    )}
                  >
                    {k.entryType}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {k.content && (
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {k.content}
                  </p>
                )}
                {k.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {k.tags.map((t) => (
                      <Badge key={t} variant="outline" className="text-xs">
                        {t}
                      </Badge>
                    ))}
                  </div>
                )}
                {k.relativePath && (
                  <p className="text-xs text-muted-foreground truncate">
                    {k.relativePath}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
