import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ensureDbReady } from "@/lib/db/init";
import { getDb } from "@/lib/db/client";
import { ProjectService } from "@/lib/domain/project-service";
import { RestoreProjectButton } from "./restore-project-button";

export default async function ArchivedProjectsPage() {
  await ensureDbReady();
  const projects = await new ProjectService(getDb()).listArchived();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">归档项目</h2>
        <p className="text-muted-foreground">归档项目不参与日常视图，可随时恢复</p>
      </div>

      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无归档项目。</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id} className="opacity-75">
              <CardHeader>
                <div className="flex items-start gap-3">
                  <span className={cn("mt-1 h-3 w-3 shrink-0 rounded-full", p.color)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg truncate">{p.name}</CardTitle>
                      <Badge variant="outline">{p.groupLabel}</Badge>
                    </div>
                    {p.description && (
                      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                        {p.description}
                      </p>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <RestoreProjectButton projectId={p.id} projectName={p.name} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
