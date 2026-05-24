import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getProject } from "@/lib/mock-data";

const OBSIDIAN_FOLDERS: Record<string, string> = {
  "proj-demo-a": "Projects/客户A/",
  "proj-demo-b": "Projects/内部平台/",
  "proj-demo-c": "Learning/CKA/",
};

export default async function NotesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) notFound();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">笔记</h2>
        <p className="text-sm text-muted-foreground">
          项目独立 Obsidian 子目录
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Obsidian 映射 · {project.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Vault：</span>
            <code className="rounded bg-muted px-1">
              /Users/you/Documents/ObsidianVault
            </code>
          </p>
          <p>
            <span className="text-muted-foreground">项目文件夹：</span>
            <code className="rounded bg-muted px-1">
              {OBSIDIAN_FOLDERS[id] ?? "Projects/_unmapped/"}
            </code>
          </p>
          <div className="flex gap-2 pt-2">
            <Badge>linked</Badge>
            <Badge variant="outline">obsidian_authoritative</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
