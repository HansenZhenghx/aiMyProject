import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getGoalsByProject, getProject } from "@/lib/mock-data";

export default async function GoalsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!getProject(id)) notFound();
  const goals = getGoalsByProject(id);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">目标与里程碑</h2>
        <p className="text-sm text-muted-foreground">当前项目规划</p>
      </div>
      {goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">该项目暂无目标</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <Card key={g.id}>
              <CardHeader>
                <CardTitle className="text-base">{g.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  成功标准：{g.criteria}
                </p>
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${g.progress}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium">{g.progress}%</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
