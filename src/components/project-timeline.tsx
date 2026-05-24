import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function ProjectTimeline({
  logs,
}: {
  logs: {
    id: string;
    action: string;
    entityType: string;
    createdAt: Date;
    payloadJson: string | null;
  }[];
}) {
  if (logs.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">项目时间线</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {logs.map((log) => (
          <div
            key={log.id}
            className="flex items-start justify-between gap-2 border-b pb-2 text-sm last:border-0"
          >
            <div>
              <Badge variant="outline" className="mr-2">
                {log.entityType}
              </Badge>
              <span>{log.action}</span>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              {log.createdAt.toLocaleString("zh-CN")}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
