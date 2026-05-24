import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function NotesPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">笔记</h2>
        <p className="text-sm text-muted-foreground">
          与本地 Obsidian Vault 目录映射（原型展示）
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Obsidian 映射</CardTitle>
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
            <code className="rounded bg-muted px-1">Projects/客户A/</code>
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
