import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mockGoals } from "@/lib/mock-data";

export default function GoalsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">目标与里程碑</h2>
        <p className="text-sm text-muted-foreground">规划中心 — 目标进度 rollup</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {mockGoals.map((g) => (
          <Card key={g.id}>
            <CardHeader>
              <CardTitle className="text-base">{g.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">成功标准：{g.criteria}</p>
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
    </div>
  );
}
